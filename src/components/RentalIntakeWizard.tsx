import * as ImagePicker from "expo-image-picker";
import { useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, TextInput, View } from "react-native";

import { showAlert } from "@/utils/alert";

import { getRentalFormValidationError, RentalFormValues, toFormValues } from "@/components/RentalForm";
import { rentalTypeLabels } from "@/domain/labels";
import { parsePastedListingText } from "@/domain/listing-import/parse-text";
import { ParsedListing } from "@/domain/listing-import/types";
import {
  getScreenshotOcrSupport,
  ocrUnavailableMessage,
  recognizeListingScreenshot,
} from "@/domain/listing-import/screenshot-ocr";
import { parsedListingToFormValues, quickRating } from "@/domain/listing-import/to-form";
import { BathroomType, RentalType } from "@/domain/types";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Text } from "@/ui/Text";
import { ColorPalette, radius, spacing } from "@/ui/theme";
import { useThemeColors } from "@/ui/theme-context";

type IntakeMode = "paste" | "screenshot" | "guided";
type WizardStep = "start" | "paste" | "screenshot" | "confirm" | "basics" | "costs" | "fit" | "feel" | "review";

type RentalIntakeWizardProps = {
  onSave: (values: RentalFormValues) => void;
};

function getReviewGuidance(parsed: ParsedListing | null) {
  if (!parsed) return null;
  if (parsed.confidence === "high") {
    return { badge: "Datos esenciales detectados", tone: "good" as const, text: "Comprueba que el nombre, la zona y el precio coinciden con el anuncio antes de guardar." };
  }
  if (parsed.confidence === "partial") {
    return { badge: "Revisión necesaria", tone: "warning" as const, text: "Completa los campos marcados para que esta opción pueda entrar en tu comparación." };
  }
  return { badge: "Pocos datos detectados", tone: "warning" as const, text: "Añade al menos nombre, zona y precio. Si tienes una captura más clara, puedes volver a analizarla." };
}

const rentalTypes: RentalType[] = ["room", "studio", "flat", "coliving", "other"];
const bathrooms: BathroomType[] = ["private", "shared", "unknown"];

const STEP_ORDER: Record<IntakeMode, WizardStep[]> = {
  paste: ["start", "paste", "confirm"],
  screenshot: ["start", "screenshot", "confirm"],
  guided: ["start", "basics", "costs", "fit", "feel", "review"],
};

const STEP_LABELS: Record<WizardStep, string> = {
  start: "Inicio",
  paste: "Pegar anuncio",
  screenshot: "Captura",
  confirm: "Confirmar",
  basics: "Qué es",
  costs: "Costes",
  fit: "Encaje",
  feel: "Valoración",
  review: "Revisar",
};

export function RentalIntakeWizard({ onSave }: RentalIntakeWizardProps) {
  const { colors } = useThemeColors();
  const styles = useWizardStyles();
  const [fullFlow, setFullFlow] = useState(false);
  const [mode, setMode] = useState<IntakeMode | null>(null);
  const [step, setStep] = useState<WizardStep>("start");
  const [pasteText, setPasteText] = useState("");
  const [parseMessage, setParseMessage] = useState<string | null>(null);
  const [lastParsed, setLastParsed] = useState<ParsedListing | null>(null);
  const [screenshotUri, setScreenshotUri] = useState<string | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [hasVisited, setHasVisited] = useState<boolean | null>(null);
  const ocrSupport = useMemo(() => getScreenshotOcrSupport(), []);
  const [form, setForm] = useState<RentalFormValues>(() => {
    const base = toFormValues();
    // El presupuesto de la búsqueda no es el precio de un anuncio nuevo.
    base.monthlyPrice = 0;
    return base;
  });

  const steps: WizardStep[] = useMemo(() => {
    if (!mode) return ["start"];
    if (fullFlow && (mode === "paste" || mode === "screenshot")) {
      return ["start", mode, "confirm", "costs", "fit", "feel", "review"];
    }
    return STEP_ORDER[mode];
  }, [mode, fullFlow]);
  const stepIndex = Math.max(0, steps.indexOf(step));
  const progress = steps.length > 1 ? (stepIndex + 1) / steps.length : 0;

  const detectedSummary = useMemo(() => {
    if (!parseMessage) return null;
    return parseMessage;
  }, [parseMessage]);
  const reviewGuidance = useMemo(() => getReviewGuidance(lastParsed), [lastParsed]);

  const patch = (patchValues: Partial<RentalFormValues>) => setForm((current) => ({ ...current, ...patchValues }));

  const goNext = () => {
    const idx = steps.indexOf(step);
    if (idx < 0 || idx >= steps.length - 1) return;
    setStep(steps[idx + 1]);
  };

  const goBack = () => {
    const idx = steps.indexOf(step);
    if (idx <= 0) {
      if (step === "start") return;
      setStep("start");
      setMode(null);
      setFullFlow(false);
      return;
    }
    setStep(steps[idx - 1]);
  };

  const startMode = (nextMode: IntakeMode) => {
    if (nextMode === "screenshot" && !ocrSupport.available) {
      showAlert("Captura no disponible aquí", ocrUnavailableMessage(ocrSupport.reason), [
        { text: "Pegar texto", onPress: () => startMode("paste") },
        { text: "Entendido", style: "cancel" },
      ]);
      return;
    }
    setMode(nextMode);
    setStep(nextMode === "paste" ? "paste" : nextMode === "screenshot" ? "screenshot" : "basics");
    setParseMessage(null);
    setScreenshotUri(null);
  };

  const pickScreenshot = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showAlert("Permiso necesario", "Activa el acceso a fotos para elegir la captura del anuncio.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 1,
      allowsEditing: true,
      legacy: true,
    });

    if (result.canceled || !result.assets[0]?.uri) return;

    const uri = result.assets[0].uri;
    setScreenshotUri(uri);
    setOcrLoading(true);
    setParseMessage(null);

    try {
      const ocr = await recognizeListingScreenshot(uri);
      setPasteText(ocr.text);
      const parsed = parsePastedListingText(ocr.text);
      setLastParsed(parsed);
      setParseMessage(`Leí ${ocr.lineCount} líneas de la captura. ${parsed.message}`);
      setForm(parsedListingToFormValues(parsed));
      setStep("confirm");
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      if (code === "OCR_EMPTY") {
        showAlert(
          "Poco texto detectado",
          "Prueba una captura recortada donde destaquen título, zona y precio. También puedes pegar el texto del anuncio.",
          [
            { text: "Pegar texto", onPress: () => startMode("paste") },
            { text: "Probar otra captura", style: "cancel" },
          ],
        );
      } else if (code.startsWith("OCR_UNAVAILABLE")) {
        showAlert("Captura no disponible", ocrUnavailableMessage(ocrSupport.available ? "device" : ocrSupport.reason));
      } else {
        showAlert("No se pudo leer la captura", "Edita el texto abajo o prueba con otra imagen.");
      }
    } finally {
      setOcrLoading(false);
    }
  };

  const analyzePaste = () => {
    if (pasteText.trim().length < 8) {
      showAlert("Añade contenido", "Pega el texto del anuncio, escribe su enlace o elige una captura.");
      return;
    }
    const parsed = parsePastedListingText(pasteText);
    setLastParsed(parsed);
    setParseMessage(parsed.message);
    setForm(parsedListingToFormValues(parsed));
    goNext();
  };

  const reanalyzeDetectedText = () => {
    if (pasteText.trim().length < 8) {
      showAlert("Falta texto", "Corrige o pega al menos una línea del anuncio antes de volver a analizar.");
      return;
    }
    const parsed = parsePastedListingText(pasteText);
    setLastParsed(parsed);
    setParseMessage(`Texto revisado. ${parsed.message}`);
    setForm(parsedListingToFormValues(parsed));
  };

  const expandToFullFlow = () => {
    setFullFlow(true);
    setStep("costs");
  };

  const saveExpress = () => {
    // No inventar valoraciones: se usan las del formulario (neutras 5 por defecto).
    const normalized: RentalFormValues = {
      ...form,
      commuteMinutes:
        form.commuteMinutes !== undefined && !Number.isFinite(form.commuteMinutes) ? undefined : form.commuteMinutes,
    };
    if (normalized.title.trim().length < 3) {
      showAlert("Falta título", "Pon un nombre corto para reconocer esta opción.");
      return;
    }
    if (normalized.locationLabel.trim().length < 2) {
      showAlert("Falta zona", "Indica barrio o zona aunque sea aproximada.");
      return;
    }
    if (normalized.monthlyPrice <= 0) {
      showAlert("Precio inválido", "El alquiler mensual debe ser mayor que 0.");
      return;
    }
    onSave(normalized);
  };

  const validateStep = (): boolean => {
    if ((step === "paste" || step === "screenshot") && pasteText.trim().length < 8) {
      showAlert("Falta contenido", "Añade texto, un enlace o una captura para analizar el anuncio.");
      return false;
    }
    if (step === "basics") {
      if (form.title.trim().length < 3) {
        showAlert("Falta título", "Pon un nombre corto para reconocer esta opción.");
        return false;
      }
      if (form.locationLabel.trim().length < 2) {
        showAlert("Falta zona", "Indica barrio o zona aunque sea aproximada.");
        return false;
      }
    }
    if (step === "costs" && form.monthlyPrice <= 0) {
      showAlert("Precio inválido", "El alquiler mensual debe ser mayor que 0.");
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep()) return;
    goNext();
  };

  const save = () => {
    const normalized: RentalFormValues = {
      ...form,
      commuteMinutes:
        form.commuteMinutes !== undefined && !Number.isFinite(form.commuteMinutes) ? undefined : form.commuteMinutes,
      size: form.size !== undefined && !Number.isFinite(form.size) ? undefined : form.size,
    };
    const error = getRentalFormValidationError(normalized);
    if (error) {
      showAlert("Datos incompletos", error);
      return;
    }
    onSave(normalized);
  };

  return (
    <View style={styles.wrap} testID="intake-wizard">
      {step !== "start" ? (
        <View style={styles.progress}>
          <Text variant="caption">
            Paso {stepIndex + 1} de {steps.length} · {STEP_LABELS[step]}
          </Text>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
        </View>
      ) : null}

      {step === "start" ? (
        <Card testID="intake-start-card">
          <Text variant="subtitle">¿Cómo lo tienes?</Text>
          <Text variant="caption">Elige la forma más rápida para ti. Te ayudaremos a completar solo lo que falte.</Text>
          <View style={styles.actions}>
            <Button
              label="Analizar captura"
              icon="image-outline"
              onPress={() => startMode("screenshot")}
              disabled={!ocrSupport.available}
              testID="intake-screenshot-mode"
            />
            <Button
              label="Pegar texto o enlace"
              icon="clipboard-outline"
              variant="secondary"
              onPress={() => startMode("paste")}
              testID="intake-paste-mode"
            />
            <Button label="No lo tengo a mano" variant="secondary" icon="chatbubble-ellipses-outline" onPress={() => startMode("guided")} testID="intake-guided-mode" />
          </View>
          {!ocrSupport.available ? (
            <Text variant="caption" style={styles.hint}>
              La lectura de capturas requiere la app compilada (no Expo Go). Usa pegar texto o el formulario.
            </Text>
          ) : (
            <Text variant="caption" style={styles.hint}>
              La captura se procesa en tu móvil.
            </Text>
          )}
        </Card>
      ) : null}

      {step === "screenshot" ? (
        <Card>
          <Text variant="subtitle">Importar desde captura</Text>
          <Text variant="caption">Elige una captura donde se vean el precio y la zona. Podrás corregir lo detectado.</Text>
          <Text variant="caption" style={styles.hint}>
            Si la página es larga, puedes recortarla aquí para que destaquen título, zona y precio.
          </Text>
          <View style={styles.privacyBadge}>
            <Text variant="caption" style={styles.privacyText}>
              Procesado en tu dispositivo
            </Text>
          </View>
          {screenshotUri ? (
            <Image source={{ uri: screenshotUri }} style={styles.preview} resizeMode="cover" accessibilityLabel="Vista previa de la captura" />
          ) : null}
          {ocrLoading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={colors.accent} />
              <Text variant="caption">Leyendo texto de la captura…</Text>
            </View>
          ) : null}
          {detectedSummary ? <Text variant="caption">{detectedSummary}</Text> : null}
          <View style={styles.row}>
            <Button label="Atrás" variant="secondary" onPress={goBack} />
            <Button label="Elegir y analizar" icon="images-outline" onPress={pickScreenshot} disabled={ocrLoading} testID="intake-pick-screenshot" />
          </View>
        </Card>
      ) : null}

      {step === "paste" ? (
        <Card testID="intake-paste-card">
          <Text variant="subtitle">Pega el anuncio</Text>
          <Text variant="caption">Pega un enlace, el texto del anuncio o ambos. Buscaremos los datos importantes.</Text>
          <Text variant="caption">Enlace o texto copiado</Text>
          <TextInput
            value={pasteText}
            onChangeText={setPasteText}
            placeholder="https://... o pega aquí el contenido del anuncio"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            multiline
            style={[styles.input, styles.multiline]}
            testID="intake-paste-text"
          />
          <View style={styles.row}>
            <Button label="Atrás" variant="secondary" onPress={goBack} />
            <Button label="Analizar" icon="sparkles-outline" onPress={analyzePaste} testID="intake-paste-analyze" />
          </View>
        </Card>
      ) : null}

      {step === "confirm" ? (
        <Card testID="intake-confirm-card">
          <Text variant="subtitle">Confirma lo importante</Text>
          {parseMessage ? <Text variant="caption">{parseMessage}</Text> : null}
          {reviewGuidance ? <Badge label={reviewGuidance.badge} tone={reviewGuidance.tone} /> : null}
          {lastParsed?.detectedLabels.length ? (
            <View style={styles.detectedRow}>
              {lastParsed.detectedLabels.map((label) => (
                <Badge key={label} label={label} tone="good" />
              ))}
            </View>
          ) : null}
          {lastParsed ? (
            <View style={styles.detectedRow}>
              {!lastParsed.title ? <Badge label="Falta nombre o dirección" tone="warning" /> : null}
              {!lastParsed.locationLabel ? <Badge label="Falta zona" tone="warning" /> : null}
              {!lastParsed.monthlyPrice ? <Badge label="Falta precio" tone="warning" /> : null}
            </View>
          ) : null}
          {reviewGuidance ? <Text variant="caption">{reviewGuidance.text}</Text> : null}
          <Field label="Nombre o dirección" value={form.title} onChange={(title) => patch({ title })} testID="intake-confirm-title" />
          <Field label="Barrio o municipio" value={form.locationLabel} onChange={(locationLabel) => patch({ locationLabel })} testID="intake-confirm-location" />
          <View style={styles.twoCols}>
            <Field
              label="Alquiler €/mes"
              value={form.monthlyPrice > 0 ? String(form.monthlyPrice) : ""}
              onChange={(raw) => patch({ monthlyPrice: Number(raw) || 0 })}
              keyboardType="numeric"
              testID="intake-confirm-price"
            />
          </View>
          <Text variant="caption">Tipo de vivienda</Text>
          <View style={styles.chips}>
            {rentalTypes.map((type) => (
              <Chip
                key={type}
                label={rentalTypeLabels[type]}
                active={form.rentalType === type}
                onPress={() => patch({ rentalType: type })}
              />
            ))}
          </View>
          {form.sourceUrl ? <ReviewLine label="Anuncio original" value={form.sourceUrl} /> : null}
          {lastParsed?.address && lastParsed.address !== form.title ? <ReviewLine label="Dirección leída" value={lastParsed.address} /> : null}
          {lastParsed?.size ? <ReviewLine label="Tamaño detectado" value={`${lastParsed.size} m²`} /> : null}
          {lastParsed?.deposit ? <ReviewLine label="Fianza detectada" value={`${lastParsed.deposit} €`} /> : null}
          {lastParsed?.agencyFee ? <ReviewLine label="Agencia detectada" value={`${lastParsed.agencyFee} €`} /> : null}
          {lastParsed?.estimatedBills ? <ReviewLine label="Gastos detectados" value={`${lastParsed.estimatedBills} €/mes`} /> : null}
          <View style={styles.row}>
            <Button label="Atrás" variant="secondary" onPress={goBack} />
            <Button label="Guardar ahora" icon="save-outline" onPress={saveExpress} testID="intake-confirm-save" />
          </View>
          <Button label="Añadir más detalles" variant="secondary" icon="arrow-forward-outline" onPress={expandToFullFlow} />
          <Text variant="caption" style={styles.hint}>Continuarás solo con los datos que falten.</Text>
          {mode === "screenshot" ? (
            <View style={styles.reanalyzeBox}>
              <Text variant="caption">¿El OCR cortó o confundió alguna palabra? Corrige el texto leído y vuelve a analizarlo.</Text>
              <TextInput
                value={pasteText}
                onChangeText={setPasteText}
                multiline
                placeholder="Texto leído de la captura"
                placeholderTextColor={colors.muted}
                style={[styles.input, styles.multiline, styles.ocrText]}
                testID="intake-ocr-text"
              />
              <Button label="Volver a analizar texto" variant="secondary" icon="refresh-outline" onPress={reanalyzeDetectedText} testID="intake-ocr-reanalyze" />
            </View>
          ) : null}
        </Card>
      ) : null}

      {step === "basics" ? (
        <Card testID="intake-guided-basics-card">
          <Text variant="subtitle">Identifica la opción</Text>
          {detectedSummary ? <Text variant="caption">{detectedSummary}</Text> : null}
          <Field label="Título" value={form.title} onChange={(title) => patch({ title })} testID="intake-guided-title" />
          <Field label="Zona o barrio" value={form.locationLabel} onChange={(locationLabel) => patch({ locationLabel })} testID="intake-guided-location" />
          <Field label="URL (opcional)" value={form.sourceUrl ?? ""} onChange={(sourceUrl) => patch({ sourceUrl })} keyboardType="url" />
          <Text variant="caption">Tipo de vivienda</Text>
          <View style={styles.chips}>
            {rentalTypes.map((type) => (
              <Chip
                key={type}
                label={rentalTypeLabels[type]}
                active={form.rentalType === type}
                onPress={() => patch({ rentalType: type })}
              />
            ))}
          </View>
          <View style={styles.row}>
            <Button label="Atrás" variant="secondary" onPress={goBack} />
            <Button label="Siguiente" icon="arrow-forward-outline" onPress={handleNext} testID="intake-guided-basics-next" />
          </View>
        </Card>
      ) : null}

      {step === "costs" ? (
        <Card testID="intake-guided-costs-card">
          <Text variant="subtitle">Coste real</Text>
          <Text variant="caption">Indica lo que sepas. Los importes desconocidos pueden quedarse a cero y revisarse después.</Text>
          <View style={styles.twoCols}>
            <Field
              label="Alquiler €/mes"
              value={String(form.monthlyPrice)}
              onChange={(raw) => patch({ monthlyPrice: Number(raw) || 0 })}
              keyboardType="numeric"
              testID="intake-guided-price"
            />
            <Field
              label="Gastos estimados"
              value={String(form.estimatedBills)}
              onChange={(raw) => patch({ estimatedBills: Number(raw) || 0 })}
              keyboardType="numeric"
              disabled={form.billsIncluded}
              testID="intake-guided-bills"
            />
            <Field
              label="Fianza"
              value={String(form.deposit)}
              onChange={(raw) => patch({ deposit: Number(raw) || 0 })}
              keyboardType="numeric"
              testID="intake-guided-deposit"
            />
            <Field
              label="Agencia"
              value={String(form.agencyFee)}
              onChange={(raw) => patch({ agencyFee: Number(raw) || 0 })}
              keyboardType="numeric"
              testID="intake-guided-agency"
            />
          </View>
          <Toggle
            label="Gastos incluidos en el precio"
            value={form.billsIncluded}
            onChange={(billsIncluded) => patch({ billsIncluded, estimatedBills: billsIncluded ? 0 : form.estimatedBills || 80 })}
          />
          <View style={styles.summaryBox}>
            <ReviewLine
              label="Coste mensual estimado"
              value={`${form.monthlyPrice + (form.billsIncluded ? 0 : form.estimatedBills)} €`}
            />
            <ReviewLine label="Entrada estimada" value={`${form.monthlyPrice + form.deposit + form.agencyFee} €`} />
          </View>
          <View style={styles.row}>
            <Button label="Atrás" variant="secondary" onPress={goBack} />
            <Button label="Siguiente" icon="arrow-forward-outline" onPress={handleNext} testID="intake-guided-costs-next" />
          </View>
        </Card>
      ) : null}

      {step === "fit" ? (
        <Card testID="intake-guided-fit-card">
          <Text variant="subtitle">Encaje con tu búsqueda</Text>
          <Text variant="caption">El trayecto al destino pesa mucho en el ranking. Si no lo sabes, déjalo vacío por ahora.</Text>
          <View style={styles.twoCols}>
            <Field
              label="Trayecto (min)"
              value={form.commuteMinutes === undefined ? "" : String(form.commuteMinutes)}
              onChange={(raw) => {
                if (raw === "") {
                  patch({ commuteMinutes: undefined });
                  return;
                }
                const value = Number(raw);
                patch({ commuteMinutes: Number.isFinite(value) ? value : undefined });
              }}
              keyboardType="numeric"
            />
            <Field
              label="Tamaño m²"
              value={form.size === undefined ? "" : String(form.size)}
              onChange={(raw) => {
                if (raw === "") {
                  patch({ size: undefined });
                  return;
                }
                const value = Number(raw);
                patch({ size: Number.isFinite(value) ? value : undefined });
              }}
              keyboardType="numeric"
            />
          </View>
          <Toggle label="Amueblado" value={form.furnished} onChange={(furnished) => patch({ furnished })} />
          <Toggle label="Contrato disponible" value={form.contractAvailable} onChange={(contractAvailable) => patch({ contractAvailable })} />
          <Text variant="caption">Baño</Text>
          <View style={styles.chips}>
            {bathrooms.map((type) => (
              <Chip
                key={type}
                label={type === "private" ? "Privado" : type === "shared" ? "Compartido" : "Sin dato"}
                active={form.bathroomType === type}
                onPress={() => patch({ bathroomType: type })}
              />
            ))}
          </View>
          <View style={styles.row}>
            <Button label="Atrás" variant="secondary" onPress={goBack} />
            <Button label="Siguiente" icon="arrow-forward-outline" onPress={handleNext} testID="intake-guided-fit-next" />
          </View>
        </Card>
      ) : null}

      {step === "feel" ? (
        <Card testID="intake-guided-feel-card">
          <Text variant="subtitle">¿Ya lo has visitado?</Text>
          <Text variant="caption">Solo pedimos una valoración personal cuando has visto la vivienda.</Text>
          <View style={styles.chips}>
            <Chip label="Todavía no" active={hasVisited === false} onPress={() => setHasVisited(false)} testID="intake-guided-not-visited" />
            <Chip label="Sí, ya lo vi" active={hasVisited === true} onPress={() => setHasVisited(true)} />
          </View>
          {hasVisited ? (
            <View style={styles.ratingGroup}>
              <RatingRow
                label="Zona"
                value={form.locationRating}
                onPick={(level) => patch({ locationRating: quickRating(level) })}
              />
              <RatingRow
                label="Calidad del piso"
                value={form.roomQualityRating}
                onPick={(level) => patch({ roomQualityRating: quickRating(level) })}
              />
              <RatingRow
                label="Sensación personal"
                value={form.personalFeelingRating}
                onPick={(level) => patch({ personalFeelingRating: quickRating(level) })}
              />
            </View>
          ) : null}
          <View style={styles.row}>
            <Button label="Atrás" variant="secondary" onPress={goBack} />
            <Button
              label="Revisar"
              icon="arrow-forward-outline"
              onPress={handleNext}
              disabled={hasVisited === null}
              testID="intake-guided-review-next"
            />
          </View>
        </Card>
      ) : null}

      {step === "review" ? (
        <Card testID="intake-guided-review-card">
          <Text variant="subtitle">Revisar y guardar</Text>
          <ReviewLine label="Título" value={form.title} />
          <ReviewLine label="Zona" value={form.locationLabel} />
          <ReviewLine label="Tipo" value={rentalTypeLabels[form.rentalType]} />
          <ReviewLine label="Precio" value={`${form.monthlyPrice} €/mes`} />
          <ReviewLine
            label="Coste total est."
            value={`${form.monthlyPrice + (form.billsIncluded ? 0 : form.estimatedBills)} €/mes`}
          />
          {form.commuteMinutes ? <ReviewLine label="Trayecto" value={`${form.commuteMinutes} min`} /> : null}
          {hasVisited ? (
            <ReviewLine label="Valoración" value={`${form.locationRating}/10 · ${form.roomQualityRating}/10 · ${form.personalFeelingRating}/10`} />
          ) : (
            <ReviewLine label="Visita" value="Todavía no visitado" />
          )}
          <View style={styles.row}>
            <Button label="Atrás" variant="secondary" onPress={goBack} />
            <Button label="Guardar opción" icon="save-outline" onPress={save} />
          </View>
        </Card>
      ) : null}
    </View>
  );
}

function Field({
  label,
  value,
  onChange,
  keyboardType,
  disabled,
  testID,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  keyboardType?: "default" | "numeric" | "url";
  disabled?: boolean;
  testID?: string;
}) {
  const { colors } = useThemeColors();
  const styles = useWizardStyles();

  return (
    <View style={styles.field}>
      <Text variant="caption">{label}</Text>
      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChange}
        keyboardType={keyboardType}
        editable={!disabled}
        placeholderTextColor={colors.muted}
        style={[styles.input, disabled && styles.inputDisabled]}
      />
    </View>
  );
}

function Chip({ label, active, onPress, testID }: { label: string; active: boolean; onPress: () => void; testID?: string }) {
  const styles = useWizardStyles();

  return (
    <Pressable testID={testID} onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text variant="caption" style={active ? styles.chipTextActive : undefined}>
        {label}
      </Text>
    </Pressable>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  const styles = useWizardStyles();

  return (
    <Pressable onPress={() => onChange(!value)} style={styles.toggle}>
      <Text>{label}</Text>
      <View style={[styles.switchTrack, value && styles.switchTrackActive]}>
        <View style={[styles.switchThumb, value && styles.switchThumbActive]} />
      </View>
    </Pressable>
  );
}

function RatingRow({
  label,
  value,
  onPick,
}: {
  label: string;
  value: number;
  onPick: (level: "low" | "mid" | "high") => void;
}) {
  const styles = useWizardStyles();
  const active = value <= 5 ? "low" : value >= 8 ? "high" : "mid";

  return (
    <View style={styles.ratingRow}>
      <Text style={styles.ratingLabel}>{label}</Text>
      <View style={styles.chips}>
        <Chip label="Bajo" active={active === "low"} onPress={() => onPick("low")} />
        <Chip label="Medio" active={active === "mid"} onPress={() => onPick("mid")} />
        <Chip label="Alto" active={active === "high"} onPress={() => onPick("high")} />
      </View>
    </View>
  );
}

function ReviewLine({ label, value }: { label: string; value: string }) {
  const styles = useWizardStyles();

  return (
    <View style={styles.reviewLine}>
      <Text variant="caption">{label}</Text>
      <Text>{value}</Text>
    </View>
  );
}

function useWizardStyles() {
  const { colors } = useThemeColors();
  return useMemo(() => createWizardStyles(colors), [colors]);
}

function createWizardStyles(colors: ColorPalette) {
  return StyleSheet.create({
  wrap: {
    gap: spacing.lg,
    // Deja recorrido de scroll al final del asistente en dispositivos con
    // barra de gestos, para que las acciones no queden recortadas.
    paddingBottom: spacing.xxl,
  },
  progress: {
    gap: spacing.xs,
  },
  progressBar: {
    backgroundColor: colors.inkSoft,
    borderRadius: radius.sm,
    height: 6,
    overflow: "hidden",
  },
  progressFill: {
    backgroundColor: colors.accent,
    height: "100%",
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  hint: {
    marginTop: spacing.md,
    textAlign: "center",
  },
  privacyBadge: {
    alignSelf: "flex-start",
    backgroundColor: colors.inkSoft,
    borderRadius: radius.sm,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  privacyText: {
    color: colors.accent,
    fontWeight: "600",
  },
  preview: {
    borderRadius: radius.md,
    height: 160,
    marginTop: spacing.md,
    width: "100%",
  },
  loadingRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  field: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 130,
  },
  input: {
    backgroundColor: colors.inkSoft,
    borderColor: colors.border,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.text,
    fontSize: 15,
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  inputDisabled: {
    opacity: 0.5,
  },
  multiline: {
    minHeight: 140,
    paddingTop: spacing.md,
    textAlignVertical: "top",
  },
  twoCols: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  chip: {
    backgroundColor: colors.inkSoft,
    borderColor: colors.border,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  chipActive: {
    backgroundColor: colors.text,
    borderColor: colors.text,
  },
  chipTextActive: {
    color: colors.surface,
  },
  toggle: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginVertical: spacing.xs,
  },
  switchTrack: {
    backgroundColor: colors.inkSoft,
    borderRadius: 16,
    height: 28,
    padding: 3,
    width: 52,
  },
  switchTrackActive: {
    backgroundColor: colors.accent,
  },
  switchThumb: {
    backgroundColor: colors.surface,
    borderRadius: 11,
    height: 22,
    width: 22,
  },
  switchThumbActive: {
    transform: [{ translateX: 24 }],
  },
  row: {
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
    marginTop: spacing.md,
  },
  ratingRow: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  ratingGroup: {
    gap: spacing.sm,
  },
  summaryBox: {
    backgroundColor: colors.inkSoft,
    borderRadius: radius.sm,
    marginTop: spacing.sm,
    padding: spacing.md,
  },
  ratingLabel: {
    fontWeight: "600",
  },
  reviewLine: {
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  detectedRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  reanalyzeBox: {
    backgroundColor: colors.inkSoft,
    borderRadius: radius.sm,
    gap: spacing.sm,
    marginTop: spacing.md,
    padding: spacing.md,
  },
  ocrText: {
    backgroundColor: colors.surface,
    minHeight: 110,
  },
  });
}
