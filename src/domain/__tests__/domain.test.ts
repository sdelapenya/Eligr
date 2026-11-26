import { getMergeStats, mergeRentalOptions } from "../collaboration";
import { resolveImportedChosenOptionId, countOptionsWithPhotos } from "../backup-import-logic";
import { getBudgetFit } from "../budget";
import { getActiveOptions } from "../filters";
import { parseBackup, serializeBackup, validateBackupImport, getBackupImportPreview } from "../export-import";
import { buildRankingReportHtml } from "../report-html";
import { buildChosenOptionSummary } from "../summary";
import { getQuickPickSubtitle } from "../quick-picks";
import { buildQuickAddRental } from "../quick-add";
import { sortRankedList } from "../list-sort";
import { canReactivateFromDiscarded } from "../limits";
import { daysUntilMoveIn } from "../move-in";
import { parsePastedListingText } from "../listing-import/parse-text";
import { isUsingSampleData } from "../sample-data";
import { rankRentals } from "../scoring";
import { getTopScoreContributions } from "../score-breakdown";
import { sampleRentalOptions, sampleSearch } from "../seed";
import { getScoreContext } from "../score-context";
import { getPendingTasks, filterPendingTasksForDisplay } from "../pending-tasks";
import { resolveVisitDebriefStatus, statusFromImpressionChip } from "../visit-debrief";
import { getHydrationPhase } from "../../store/hydration-state";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(`FAIL: ${message}`);
}

function run() {
  assert(getHydrationPhase(false, null, false) === "loading", "hydration starts locked");
  assert(getHydrationPhase(false, null, true) === "slow", "slow hydration stays locked");
  assert(getHydrationPhase(false, "storage failed", true) === "error", "hydration error stays locked");
  assert(getHydrationPhase(true, null, true) === "ready", "only completed hydration unlocks store");

  assert(statusFromImpressionChip("") === undefined, "empty impression does not change status");
  assert(statusFromImpressionChip("No convence, descartaría") === "visited", "impression never auto-discards");
  assert(
    resolveVisitDebriefStatus("", "", 0, "new") === "new",
    "empty debrief keeps status",
  );
  assert(
    resolveVisitDebriefStatus("Me gustó, encaja con lo que busco", "", 1, "new") === "visited",
    "positive impression marks visited only",
  );
  assert(
    resolveVisitDebriefStatus("Me gustó", "Marcar como favorita", 1, "new") === "favorite",
    "explicit next-action can set favorite",
  );
  assert(
    resolveVisitDebriefStatus("", "Descartar esta opción", 0, "visited") === "discarded",
    "explicit next-action can discard",
  );

  const parsed = parsePastedListingText("Habitación en Chamberí\n750 €/mes\nGastos incluidos");
  assert(parsed.monthlyPrice === 750, "parse price");
  assert(Boolean(parsed.title), "parse title");
  const linkOnly = parsePastedListingText("", "https://www.idealista.com/inmueble/123/");
  assert(linkOnly.sourceUrl?.includes("idealista.com") === true, "keep link-only listing");
  assert(linkOnly.monthlyPrice === undefined, "link-only listing does not invent price");
  const idealistaOcr = parsePastedListingText(
    "< Listado\nHabitación\n700 €/mes\nAlquiler de habitación en Calle de José Ortega y Gasset, 92\nLista, Madrid",
  );
  assert(idealistaOcr.title === "Alquiler de habitación en Calle de José Ortega y Gasset, 92", "prefer listing heading over portal navigation");

  const wrappedIdealistaOcr = parsePastedListingText(
    "< Listado\nHabitación\nAlquiler de habitación en\nCalle de José Ortega y Gasset, 92\nLista, Madrid\n700 €/mes",
  );
  assert(
    wrappedIdealistaOcr.title === "Alquiler de habitación en Calle de José Ortega y Gasset, 92",
    "join wrapped listing heading from OCR",
  );

  const twiceWrappedIdealistaOcr = parsePastedListingText(
    "< Listado\nAlquiler de habitación en\nCalle de José Ortega y\nGasset, 92\nLista, Madrid\n700 €/mes",
  );
  assert(
    twiceWrappedIdealistaOcr.title === "Alquiler de habitación en Calle de José Ortega y Gasset, 92",
    "join a street address wrapped across two OCR continuation lines",
  );
  assert(idealistaOcr.locationLabel === "Lista", "prefer barrio-city location over street heading");

  const addressOnlyOcr = parsePastedListingText(
    "Fotocasa\nHabitación\nCalle de Alcalá\n123, 4º B\n650 €/mes\nFianza 1.300 €",
  );
  assert(addressOnlyOcr.title === "Habitación en Calle de Alcalá 123, 4º B", "build a useful title from a split OCR address");
  assert(addressOnlyOcr.locationLabel === undefined, "never use a street as a barrio or municipality");
  assert(addressOnlyOcr.monthlyPrice === 650, "prefer monthly rent over a different euro amount");
  assert(addressOnlyOcr.deposit === 1300, "extract labelled deposit independently");

  const streetThenTown = parsePastedListingText(
    "Alquiler de piso en Calle Real 23\nFuenlabrada\n850 €/mes",
  );
  assert(streetThenTown.locationLabel === "Fuenlabrada", "read a municipality placed below a street in OCR");

  const splitStreetThenTown = parsePastedListingText(
    "Calle de Alcala\n123\nFuenlabrada\n650 EUR",
  );
  assert(
    splitStreetThenTown.locationLabel === "Fuenlabrada",
    "read a municipality after an OCR-split street number",
  );
  assert(
    splitStreetThenTown.title === "Vivienda en Calle de Alcala 123",
    "keep an OCR-split street in the title while reading the following municipality",
  );

  const labeledTown = parsePastedListingText(
    "Piso exterior\nC/ Mayor 4\nMunicipio: Móstoles\n900 €/mes",
  );
  assert(labeledTown.locationLabel === "Móstoles", "prefer an explicitly labelled municipality over a street");

  const streetCommaTown = parsePastedListingText(
    "Calle de Alcalá, Madrid\n1.100 €/mes",
  );
  assert(streetCommaTown.locationLabel === undefined, "do not mistake an address-city line for a barrio-city pair");

  const linkAndText = parsePastedListingText(
    "https://www.idealista.com/inmueble/456/\nPiso luminoso en Ruzafa\nRuzafa, Valencia\n950 euros al mes",
  );
  assert(linkAndText.sourceUrl?.endsWith("/456/") === true, "separate URL pasted in the same field as listing text");
  assert(linkAndText.monthlyPrice === 950, "parse euros per month written as words");
  assert(linkAndText.locationLabel === "Ruzafa", "extract locality without a fixed city list");

  const inlinePortalCopy = parsePastedListingText(
    "Alquiler de piso en Calle de la Constancia, 9, Prosperidad, Madrid. 1.500 EUR/mes. Fianza: 1 mes. 65 m2. 2 habitaciones.",
  );
  assert(inlinePortalCopy.monthlyPrice === 1500, "parse a monthly EUR amount from a one-line portal copy");
  assert(inlinePortalCopy.locationLabel === "Prosperidad", "prefer an inline barrio over street and city");
  assert(inlinePortalCopy.deposit === 1500, "derive a one-month deposit from the parsed monthly rent");
  assert(inlinePortalCopy.rentalType === "flat", "do not classify a flat as a room because it has bedrooms");

  const depositBeforeRent = parsePastedListingText("Fianza 1.200 €\nAlquiler mensual 700 €\nZona de Triana\nPiso exterior");
  assert(depositBeforeRent.monthlyPrice === 700, "do not mistake deposit for monthly rent");
  assert(depositBeforeRent.deposit === 1200, "keep deposit when it appears before rent");
  assert(depositBeforeRent.locationLabel === "Triana", "stop labelled location at the end of its OCR line");

  const abbreviatedAddress = parsePastedListingText("Habitación\nC/ Fuencarral 81\nMalasaña, Madrid\n720 €/mes\nGastos 60 €");
  assert(abbreviatedAddress.title === "Habitación en C/ Fuencarral 81", "recognize abbreviated street address from OCR");
  assert(abbreviatedAddress.estimatedBills === 60, "extract labelled monthly expenses separately");

  const singleLinePortalCopy = parsePastedListingText(
    "Alquiler de piso en Calle de la Constancia 9, Prosperidad, Madrid. 1500 EUR al mes. 2 habitaciones, 65 m2.",
  );
  assert(
    singleLinePortalCopy.title === "Alquiler de piso en Calle de la Constancia 9, Prosperidad, Madrid.",
    "keep a one-line portal title free of price and feature metadata",
  );
  assert(singleLinePortalCopy.locationLabel === "Prosperidad", "parse a compact barrio in a one-line portal copy");
  assert(singleLinePortalCopy.monthlyPrice === 1500, "parse a one-line monthly price");

  const pricey = { ...sampleRentalOptions[0], monthlyPrice: 900, billsIncluded: true, estimatedBills: 0 };
  assert(getBudgetFit(pricey, 800) === "over", "budget over");

  const active = getActiveOptions(sampleRentalOptions);
  assert(active.length > 0, "active options");

  assert(isUsingSampleData(sampleRentalOptions), "detect sample data");

  const backup = serializeBackup(parseBackup(serializeBackup({ version: 1, exportedAt: "", search: sampleSearch, rentalOptions: sampleRentalOptions }))!);
  assert(backup.includes('"version": 1'), "backup roundtrip");

  assert(daysUntilMoveIn("2026-07-01") !== null, "move in parse");

  assert(canReactivateFromDiscarded(4, false), "can reactivate an option");
  assert(canReactivateFromDiscarded(12, false), "can reactivate without an artificial limit");
  assert(canReactivateFromDiscarded(12, true), "legacy premium flag remains compatible");

  const oversizedBackup = {
    version: 1 as const,
    exportedAt: "",
    search: sampleSearch,
    rentalOptions: Array.from({ length: 6 }, (_, index) => ({
      ...sampleRentalOptions[0],
      id: `rental-x-${index}`,
      status: "new" as const,
    })),
  };
  assert(validateBackupImport(oversizedBackup, false) === "ok", "import unlimited backup");
  assert(validateBackupImport(oversizedBackup, true) === "ok", "legacy premium backup remains compatible");

  const sanitized = parseBackup(
    JSON.stringify({
      version: 1,
      exportedAt: "",
      search: sampleSearch,
      rentalOptions: [{ ...sampleRentalOptions[0], monthlyPrice: "oops", locationRating: 99 }],
    }),
  );
  assert(sanitized?.rentalOptions[0].monthlyPrice === 0, "sanitize invalid monthly price");
  assert(sanitized?.rentalOptions[0].locationRating === 10, "clamp rating");

  const checklistBackup = parseBackup(
    JSON.stringify({
      version: 1,
      exportedAt: "",
      search: sampleSearch,
      rentalOptions: [
        {
          ...sampleRentalOptions[0],
          visitChecklist: { noise: "ok", light: "bogus", humidity: "issue", extra: "bad" },
        },
      ],
    }),
  );
  assert(checklistBackup?.rentalOptions[0].visitChecklist.noise === "ok", "sanitize checklist valid key");
  assert(checklistBackup?.rentalOptions[0].visitChecklist.light === "pending", "sanitize checklist invalid value");
  assert(checklistBackup?.rentalOptions[0].visitChecklist.humidity === "issue", "sanitize checklist issue");

  const singleRank = rankRentals([sampleRentalOptions[0]], sampleSearch.priorities, getScoreContext(sampleSearch));
  assert(singleRank[0].score.orientative === true, "single option orientative");
  assert(singleRank[0].score.overallScore <= 72, "single option score capped");

  const visitPending = getPendingTasks([
    { ...sampleRentalOptions[0], status: "visit_planned", visitNextAction: "" },
  ]);
  assert(visitPending[0]?.actionLabel === "Registrar visita", "visit task action label");
  assert(visitPending[0]?.kindLabel === "Visita", "visit task kind label");

  const withFollowup = getPendingTasks([
    { ...sampleRentalOptions[0], status: "new", visitNextAction: "Pedir contrato" },
  ]);
  assert(withFollowup.some((t) => t.kind === "followup"), "followup task");

  const filtered = filterPendingTasksForDisplay(visitPending, "/visit");
  assert(filtered.length === 0, "hide visit tasks when hint covers visit");

  const ranked = rankRentals(sampleRentalOptions.slice(0, 2), sampleSearch.priorities, getScoreContext(sampleSearch));
  assert(getQuickPickSubtitle("cheapest", ranked[0]).includes("€/mes"), "quick pick cheapest subtitle");
  assert(getQuickPickSubtitle("lowRisk", ranked[0]).length > 0, "quick pick low risk subtitle");

  const preview = getBackupImportPreview(serializeBackup({ version: 1, exportedAt: "", search: sampleSearch, rentalOptions: sampleRentalOptions }), false);
  assert(preview.valid && preview.searchTitle.length > 0, "backup import preview valid");
  assert(getBackupImportPreview("{bad", false).valid === false, "backup import preview invalid");

  const quick = buildQuickAddRental({ title: "Piso test", monthlyPrice: 650, locationLabel: "Ruzafa" });
  assert(quick.monthlyPrice === 650 && quick.locationLabel === "Ruzafa", "quick add rental");
  assert(quick.contractAvailable === false, "quick add does not invent contract");
  assert(quick.deposit === 0 && quick.estimatedBills === 0, "quick add leaves costs unknown");
  assert(quick.locationRating === 5, "quick add uses neutral ratings");

  const quickWithPhoto = buildQuickAddRental({
    title: "Piso test",
    monthlyPrice: 650,
    locationLabel: "Ruzafa",
    photoUri: "file:///photo.jpg",
  });
  assert(quickWithPhoto.photoUri === "file:///photo.jpg", "quick add photo");

  const fullRank = rankRentals(sampleRentalOptions, sampleSearch.priorities, getScoreContext(sampleSearch));
  const byPrice = sortRankedList(fullRank, "price_asc");
  assert(byPrice[0].option.monthlyPrice <= byPrice[byPrice.length - 1].option.monthlyPrice, "sort price asc");
  const topContrib = getTopScoreContributions(fullRank[0].score, 2);
  assert(topContrib.length >= 1 && topContrib.length <= 2, "top score contributions");
  assert(topContrib[0].weightedPoints >= (topContrib[1]?.weightedPoints ?? 0), "contributions sorted");

  const chosenSummary = buildChosenOptionSummary(sampleSearch, fullRank[0].option, fullRank[0].score);
  assert(chosenSummary.includes("Mi elección"), "chosen option summary");

  const reportHtml = buildRankingReportHtml(sampleSearch, fullRank);
  assert(reportHtml.includes("<table>"), "ranking report html table");
  assert(reportHtml.includes("Informe de comparación Eligr"), "ranking report title");

  const [first, second] = sampleRentalOptions;
  const merged = mergeRentalOptions([first], [{ ...second, title: "Importado" }], "search-1");
  assert(merged.length === 2, "merge adds new option");
  const mergeStats = getMergeStats([first], [{ ...first, title: "Actualizado", updatedAt: "2099-01-01T00:00:00.000Z" }]);
  assert(mergeStats.updatedOptions === 1, "merge detects update");

  const chosenMerge = resolveImportedChosenOptionId("merge", "rental-2", merged, "rental-1");
  assert(chosenMerge === "rental-1", "merge keeps current chosen option");
  const chosenReplace = resolveImportedChosenOptionId("replace", "rental-2", merged, "rental-1");
  assert(chosenReplace === "rental-2", "replace uses backup chosen when valid");
  assert(countOptionsWithPhotos([{ ...first, photoUri: "file:///x.jpg" }]) === 1, "photo count");

  console.log("All domain tests passed.");
}

run();
