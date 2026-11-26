import { BathroomType, RentalType } from "../types";
import { ParsedListing } from "./types";

const PORTAL_NOISE =
  /^(?:[‹<]?\s*listado|guardar(?:\s+favorito)?|descartar|compartir|contactar|llamar|enviar mensaje|ver mapa|ver fotos|siguiente|anterior|idealista|fotocasa|pisos\.com|badi|yaencontre|habitaclia|publicidad)$/i;
const MONEY_CONTEXT = /fianza|dep[oó]sito|honorarios|comisi[oó]n|agencia|gastos|suministros/i;
const STREET_PREFIX =
  /^(?:c(?:alle\b|\/)|av(?:enida\b|\.)|p(?:aseo\b|\/)|pl(?:aza\b|\.)|ronda\b|camino\b|carretera\b|traves[ií]a\b|urbanizaci[oó]n\b|barrio\b|gran v[ií]a\b)/i;
const LISTING_HEADING =
  /^(?:alquiler|venta)\s+de\s+(?:habitaci[oó]n|piso|apartamento|estudio|casa|chalet|[áa]tico|d[uú]plex|loft)\b/i;

function parseEuroAmount(raw?: string | number | null): number | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const normalized = String(raw)
    .replace(/\s/g, "")
    .replace(/\.(?=\d{3}(\D|$))/g, "")
    .replace(",", ".")
    .replace(/[^\d.]/g, "");
  const value = Number(normalized);
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

function euroAmounts(text: string): number[] {
  return [...text.matchAll(/(\d{1,3}(?:[.\s]\d{3})+|\d+)(?:[.,]\d+)?\s*(?:€|eur(?:os?)?)/gi)]
    .map((match) => parseEuroAmount(match[0]))
    .filter((value): value is number => value !== undefined);
}

function extractMonthlyPrice(lines: string[]): number | undefined {
  for (const line of lines) {
    const monthlyMarker = line.match(/(?:€|eur(?:os?)?).{0,12}(?:\/\s*mes|al mes|mensual)/i);
    if (monthlyMarker?.index !== undefined) {
      // Una copia móvil puede poner renta y fianza en la misma línea. Elegir
      // el último importe que aparece antes del marcador mensual evita que la
      // fianza posterior invalide o suplante el alquiler.
      const beforeMonthlyMarker = line.slice(0, monthlyMarker.index + monthlyMarker[0].length);
      const monthlyAmount = euroAmounts(beforeMonthlyMarker).at(-1);
      if (monthlyAmount) return monthlyAmount;
    }

    if (/(?:alquiler|renta).{0,24}(?:€|eur)/i.test(line)) {
      const monthlyAmount = euroAmounts(line)[0];
      if (monthlyAmount) return monthlyAmount;
    }
  }

  for (const line of lines) {
    if (MONEY_CONTEXT.test(line)) continue;
    const amount = euroAmounts(line)[0];
    if (amount) return amount;
  }
  return undefined;
}

function extractUrl(text: string): string | undefined {
  const match = text.match(/https?:\/\/[^\s)]+/i);
  return match?.[0].replace(/[),.]+$/, "");
}

function isLocalityLine(line: string): boolean {
  return (
    /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\s\-']{1,35},\s*[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\s\-']{1,35}$/.test(line) &&
    !isAddressLine(line)
  );
}

function isAddressLine(line: string): boolean {
  return STREET_PREFIX.test(line) || /\b(?:calle|avenida|paseo|plaza|ronda|camino|carretera|traves[ií]a)\b/i.test(line);
}

function isLocationCandidate(value: string): boolean {
  return (
    value.length >= 2 &&
    value.length <= 40 &&
    !isAddressLine(value) &&
    !PORTAL_NOISE.test(value) &&
    !/\d|(?:€|eur(?:os?)?)|m(?:²|2)\b/i.test(value) &&
    !/^(?:alquiler|venta|habitaci[oó]n|piso|apartamento|estudio|casa|chalet|[áa]tico|d[uú]plex|loft|fotos?|caracter[ií]sticas|descripci[oó]n)$/i.test(value)
  );
}

function isUsefulLine(line: string): boolean {
  return (
    line.length >= 3 &&
    !PORTAL_NOISE.test(line) &&
    !/^https?:\/\//i.test(line) &&
    !/(?:€|eur(?:os?)?)|m(?:²|2)\b/i.test(line)
  );
}

function joinHeading(lines: string[], index: number): string {
  const parts = [lines[index]];
  for (let offset = 1; offset <= 2; offset += 1) {
    const next = lines[index + offset];
    if (!next || !isUsefulLine(next) || isLocalityLine(next)) break;
    const current = parts.join(" ");
    const needsContinuation = /\b(?:en|de|del|la|el|y)\s*$/i.test(current) || (isAddressLine(current) && !/\d\s*$/.test(current));
    if (!needsContinuation) break;
    parts.push(next);
  }
  return parts.join(" ").replace(/\s+/g, " ").slice(0, 120);
}

function trimTitleMetadata(value: string): string {
  // Al pegar una ficha móvil en una sola línea, el título, precio y
  // características pueden llegar juntos. El importe no forma parte del
  // nombre del anuncio y hace la revisión mucho menos legible.
  const priceIndex = value.search(/\s+(?:\d{1,3}(?:[.\s]\d{3})+|\d+)(?:[.,]\d+)?\s*(?:€|eur(?:os?)?)/i);
  return (priceIndex >= 0 ? value.slice(0, priceIndex) : value).trim().slice(0, 120);
}

function extractTitle(lines: string[], rentalType?: RentalType): string | undefined {
  const headingIndex = lines.findIndex((line) => LISTING_HEADING.test(line));
  if (headingIndex >= 0) return trimTitleMetadata(joinHeading(lines, headingIndex));

  const addressIndex = lines.findIndex(isAddressLine);
  if (addressIndex >= 0) {
    const address = joinHeading(lines, addressIndex);
    const prefix = rentalType === "room" ? "Habitación en" : rentalType === "studio" ? "Estudio en" : "Vivienda en";
    return trimTitleMetadata(`${prefix} ${address}`);
  }

  const candidate = lines.find(
    (line) =>
      line.length >= 8 &&
      isUsefulLine(line) &&
      !/^(?:habitaci[oó]n|piso|apartamento|estudio|casa|chalet|[áa]tico|d[uú]plex|loft)$/i.test(line),
  );
  return candidate ? trimTitleMetadata(candidate) : undefined;
}

function extractAddress(lines: string[]): string | undefined {
  // Para mostrar una dirección separada exigimos que la línea empiece por el
  // prefijo de vía. Así un titular como «Alquiler ... en Calle X» no aparece
  // duplicado como título y dirección.
  const addressIndex = lines.findIndex((line) => STREET_PREFIX.test(line));
  return addressIndex >= 0 ? joinHeading(lines, addressIndex) : undefined;
}

function extractLocation(lines: string[], title?: string): string | undefined {
  const locality = lines.find(isLocalityLine);
  if (locality) return locality.split(",")[0]?.trim();

  // Al copiar desde un portal móvil, dirección, barrio y ciudad pueden quedar
  // en una sola línea: «Calle X, 12, Prosperidad, Madrid». El barrio es útil
  // para comparar; la calle no debe ocupar ese campo.
  for (const line of lines) {
    const inlineAddressLocation = line.match(
      /(?:calle|avenida|paseo|plaza|ronda|camino|carretera|traves[ií]a|c\/|av\.)\b[^,\n]{0,80},\s*(?:\d+[^,\n]*,\s*)?([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ '\-]{1,38}),\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ '\-]{1,38})(?:[.\n]|$)/i,
    );
    const barrio = inlineAddressLocation?.[1]?.trim();
    const city = inlineAddressLocation?.[2]?.trim();
    if (barrio && city && isLocationCandidate(barrio) && isLocationCandidate(city)) return barrio;
  }

  for (const line of lines) {
    const labeled = line
      .match(/^(?:ubicaci[oó]n|localidad|municipio|poblaci[oó]n|ciudad|distrito|zona|barrio)\s*[:\-]?\s*(.+)$/i)?.[1]
      ?.replace(/^de\s+/i, "")
      .trim();
    if (labeled && isLocationCandidate(labeled)) return labeled;
  }

  const text = lines.join("\n");
  const patterns = [
    /Distrito[ \t]+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ \t\-']{2,34})/i,
    /(?:zona|barrio)[ \t]+(?:de[ \t]+)?([A-Za-zÀ-ÿ0-9][A-Za-zÀ-ÿ0-9 \t\-']{2,39})/i,
  ];
  for (const pattern of patterns) {
    const value = text.match(pattern)?.[1]?.trim();
    if (value && isLocationCandidate(value)) return value;
  }

  // Algunas capturas separan la dirección y el municipio en dos líneas. Solo
  // aceptamos la línea siguiente si no parece una calle, precio ni encabezado.
  const addressIndex = lines.findIndex(isAddressLine);
  if (addressIndex >= 0) {
    // OCR suele separar el número (o piso) de la calle. En ese caso el
    // municipio queda dos líneas después; no hay que abandonar la búsqueda
    // al encontrar esa continuación numérica de la dirección.
    for (let offset = 1; offset <= 2; offset += 1) {
      const afterAddress = lines[addressIndex + offset]?.trim();
      if (!afterAddress) break;
      if (isLocationCandidate(afterAddress)) return afterAddress;
      if (!/^\d/.test(afterAddress)) break;
    }
  }

  const titleLocation = title?.match(/\ben\s+([^,\n]{2,40})$/i)?.[1]?.trim();
  if (titleLocation && isLocationCandidate(titleLocation)) return titleLocation;

  // Una calle es una dirección útil para el título, pero nunca una zona: dejar
  // este campo vacío obliga a confirmarlo en vez de inventar una localidad.
  return undefined;
}

function extractSize(text: string): number | undefined {
  const match = text.match(/(\d{1,3}(?:[.,]\d+)?)\s*m(?:²|2)\b/i);
  return match ? parseEuroAmount(match[1]) : undefined;
}

function extractContextAmount(lines: string[], context: RegExp): number | undefined {
  const line = lines.find((candidate) => context.test(candidate) && euroAmounts(candidate).length > 0);
  return line ? euroAmounts(line)[0] : undefined;
}

function extractDeposit(lines: string[], monthlyPrice?: number): number | undefined {
  const text = lines.join("\n");
  const monthsMatch = text.match(/(?:fianza|dep[oó]sito)[^0-9]{0,20}(\d+)\s*mes/i);
  if (monthsMatch && monthlyPrice) return monthlyPrice * Number(monthsMatch[1]);
  return extractContextAmount(lines, /fianza|dep[oó]sito/i);
}

function detectRentalType(lower: string): RentalType | undefined {
  // «2 habitaciones» describe la distribución de un piso, no que se alquile
  // una habitación. Solo la forma singular clasifica un anuncio como room.
  if (/\bhabitaci[oó]n\b|\broom\b/i.test(lower)) return "room";
  if (/estudio|\bstudio\b/i.test(lower)) return "studio";
  if (/coliving/i.test(lower)) return "coliving";
  if (/piso|apartamento|casa|chalet|[áa]tico|d[uú]plex|loft/i.test(lower)) return "flat";
  return undefined;
}

const FIELD_LABELS: Record<string, string> = {
  title: "Nombre o dirección",
  address: "Dirección",
  sourceUrl: "Enlace",
  monthlyPrice: "Precio",
  locationLabel: "Zona",
  size: "Tamaño",
  deposit: "Fianza",
  agencyFee: "Agencia",
  estimatedBills: "Gastos mensuales",
  rentalType: "Tipo",
  bathroomType: "Baño",
  billsIncluded: "Gastos incluidos",
  furnished: "Amueblado",
  contractAvailable: "Contrato",
};

export function parsePastedListingText(rawText: string, optionalUrl?: string): ParsedListing {
  const normalizedText = rawText.replace(/\r/g, "").trim();
  const sourceUrl = optionalUrl?.trim() || extractUrl(normalizedText);
  const textWithoutUrls = normalizedText.replace(/https?:\/\/[^\s)]+/gi, " ").trim();
  if (textWithoutUrls.length < 8) {
    return {
      sourceUrl,
      confidence: "low",
      message: sourceUrl
        ? "Enlace guardado. Añade una captura o pega el texto del anuncio para completar los datos automáticamente."
        : "Pega al menos el nombre, precio o zona del anuncio.",
      detectedLabels: sourceUrl ? ["Enlace"] : [],
    };
  }

  const lines = textWithoutUrls
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const usefulLines = lines.filter((line) => !PORTAL_NOISE.test(line));
  const lower = textWithoutUrls.toLowerCase();
  const rentalType = detectRentalType(lower);
  const monthlyPrice = extractMonthlyPrice(usefulLines);
  const title = extractTitle(usefulLines, rentalType);
  const address = extractAddress(usefulLines);
  const locationLabel = extractLocation(usefulLines, title);
  const size = extractSize(textWithoutUrls);
  const deposit = extractDeposit(usefulLines, monthlyPrice);
  const billsExcluded = /gastos no incluidos|gastos no inclu[ií]dos|sin gastos incluidos|suministros no incluidos/i.test(textWithoutUrls);
  const billsIncluded = /gastos incluidos|suministros incluidos/i.test(textWithoutUrls) && !billsExcluded;
  const bathroomType: BathroomType | undefined = /baño privado|bano privado/i.test(lower)
    ? "private"
    : /baño compartido|bano compartido/i.test(lower)
      ? "shared"
      : undefined;

  const parsed = {
    title,
    address,
    sourceUrl,
    monthlyPrice,
    locationLabel,
    size,
    deposit,
    estimatedBills: billsIncluded ? 0 : extractContextAmount(usefulLines, /gastos|suministros/i),
    rentalType,
    bathroomType,
    billsIncluded: billsExcluded ? false : billsIncluded ? true : undefined,
    furnished: /sin amueblar|no amueblado/i.test(textWithoutUrls)
      ? false
      : /amueblad/i.test(textWithoutUrls)
        ? true
        : undefined,
    contractAvailable: /sin contrato|no (?:se )?hace contrato/i.test(textWithoutUrls)
      ? false
      : /contrato de arrendamiento|contrato disponible|se hace contrato/i.test(textWithoutUrls)
        ? true
        : undefined,
    agencyFee: extractContextAmount(usefulLines, /honorarios|comisi[oó]n|agencia/i),
    notes: usefulLines.slice(0, 6).join(" · "),
  };

  const detectedLabels = Object.entries(parsed)
    .filter(([key, value]) => key !== "notes" && value !== undefined && value !== "")
    .map(([key]) => FIELD_LABELS[key] ?? key);

  const essentialCount = [parsed.title, parsed.monthlyPrice, parsed.locationLabel].filter(Boolean).length;
  const confidence = essentialCount === 3 ? "high" : essentialCount >= 1 ? "partial" : "low";
  const missing = [!parsed.title && "nombre o dirección", !parsed.monthlyPrice && "precio", !parsed.locationLabel && "zona"]
    .filter(Boolean)
    .join(", ");
  const message =
    confidence === "high"
      ? `He encontrado los 3 datos esenciales y ${Math.max(0, detectedLabels.length - 3)} datos adicionales.`
      : `He encontrado ${essentialCount} de 3 datos esenciales. Revisa ${missing}.`;

  return { ...parsed, confidence, message, detectedLabels };
}
