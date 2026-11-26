import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Linking, Pressable, StyleSheet, Switch, View } from "react-native";

import { getActiveOptions, getScoringPool } from "@/domain/filters";
import { getBackupImportPreview, countOptionsWithPhotos } from "@/domain/export-import";
import type { ImportBackupMode } from "@/domain/collaboration";
import { shareCollaborationPack } from "@/utils/share-collaboration";
import { ImportModeChips } from "@/components/ImportModeChips";
import { buildRankingReportHtml } from "@/domain/report-html";
import { getScoreContext } from "@/domain/score-context";
import { rankRentals } from "@/domain/scoring";
import { ensureVisitReminderPermissions } from "@/domain/visit-reminders";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useEligrStore } from "@/store/useEligrStore";
import { showToast } from "@/store/toastStore";
import { showAlert, showDestructiveConfirm } from "@/utils/alert";
import { shareHtmlReport } from "@/utils/share-report";
import { shareContent } from "@/utils/share-content";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Input } from "@/ui/Input";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { ThemeMode, spacing } from "@/ui/theme";
import { useThemeColors } from "@/ui/theme-context";

const PRIVACY_POLICY_URL = "https://sdelapenya.github.io/Eligr/privacy.html";
const FEEDBACK_EMAIL_URL = "mailto:sdelapenya1991@gmail.com?subject=Comentario%20sobre%20Eligr";

export default function PremiumScreen() {
  const search = useEligrStore((state) => state.search);
  const rentalOptions = useEligrStore((state) => state.rentalOptions);
  const activeCount = getActiveOptions(rentalOptions).length;
  const resetToSampleData = useEligrStore((state) => state.resetToSampleData);
  const exportBackupJson = useEligrStore((state) => state.exportBackupJson);
  const importBackupJson = useEligrStore((state) => state.importBackupJson);
  const visitRemindersEnabled = useEligrStore((state) => state.appMeta.visitRemindersEnabled);
  const chosenOptionId = useEligrStore((state) => state.appMeta.chosenOptionId);
  const chosenOption = rentalOptions.find((item) => item.id === chosenOptionId);
  const setVisitRemindersEnabled = useEligrStore((state) => state.setVisitRemindersEnabled);
  const themeMode = useEligrStore((state) => state.appMeta.themeMode ?? "light");
  const setThemeMode = useEligrStore((state) => state.setThemeMode);
  const { colors, isDark } = useThemeColors();
  const [importText, setImportText] = useState("");
  const [pendingFileImport, setPendingFileImport] = useState<string | null>(null);
  const [showAdvancedImport, setShowAdvancedImport] = useState(false);
  const [showDataTools, setShowDataTools] = useState(false);
  const [importMode, setImportMode] = useState<ImportBackupMode>("merge");

  const previewSource = pendingFileImport ?? importText;
  const importPreview = useMemo(
    () => (previewSource.trim() ? getBackupImportPreview(previewSource, true, rentalOptions, importMode) : null),
    [previewSource, rentalOptions, importMode],
  );

  const resetData = () => {
    showDestructiveConfirm("Restablecer datos", "Volverás a la búsqueda y opciones de ejemplo. Tus cambios locales se perderán.", resetToSampleData);
  };

  const photoCount = useMemo(() => countOptionsWithPhotos(rentalOptions), [rentalOptions]);

  const shareBackup = async () => {
    const json = exportBackupJson();
    await shareContent({ message: json, title: "Backup Eligr" });
  };

  const shareBackupWithPhotoNotice = () => {
    if (photoCount > 0) {
      showAlert(
        "Fotos no incluidas en el backup",
        `Tienes ${photoCount} foto${photoCount === 1 ? "" : "s"} en opciones guardadas. No se exportan: solo texto y datos. En otro móvil tendrás que añadirlas de nuevo en cada piso.`,
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Compartir igual", onPress: () => void shareBackup() },
        ],
      );
      return;
    }
    void shareBackup();
  };

  const shareCollaborationInvite = async () => {
    if (activeCount === 0) {
      showAlert(
        "Sin opciones para compartir",
        "Añade al menos un alquiler antes de invitar. El backup incluye tus pisos y prioridades.",
        [{ text: "Añadir opción", onPress: () => router.push("/rental/new") }, { text: "Cancelar", style: "cancel" }],
      );
      return;
    }
    await shareCollaborationPack(search, exportBackupJson);
    showToast("Si cancelaste el primer mensaje, vuelve a pulsar Invitar.");
  };

  const exportBackupFile = async () => {
    const runExport = async () => {
      try {
        const { exportBackupToFile } = await import("@/domain/backup-files");
        const result = await exportBackupToFile(exportBackupJson());
        if (result === "unavailable") {
          showAlert("No disponible", "Tu dispositivo no permite guardar archivos. Usa compartir texto.");
        }
      } catch {
        showAlert("Requiere rebuild", "Ejecuta npm run android:dev para activar backup por archivo en este dispositivo.");
      }
    };

    if (photoCount > 0) {
      showAlert(
        "Fotos no incluidas en el archivo",
        `El backup no lleva las ${photoCount} foto${photoCount === 1 ? "" : "s"} de tus opciones. Solo datos y texto.`,
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Guardar igual", onPress: () => void runExport() },
        ],
      );
      return;
    }
    await runExport();
  };

  const applyImport = (raw: string) => {
    const result = importBackupJson(raw, importMode);
    if (result === "imported") {
      setImportText("");
      setPendingFileImport(null);
      showAlert(
        "Importado",
        importMode === "merge"
          ? "Se han combinado las opciones del backup con las tuyas."
          : "Tu búsqueda y opciones se han restaurado.",
      );
    } else {
      showAlert("Error", "El backup no es válido. Debe ser un archivo exportado por Eligr.");
    }
  };

  const confirmImport = (raw: string) => {
    showDestructiveConfirm(
      importMode === "merge" ? "Combinar backup" : "Importar backup",
      importMode === "merge"
        ? "Se añadirán o actualizarán opciones del backup. Tu búsqueda y prioridades se mantienen."
        : "Se reemplazarán tu búsqueda y todas las opciones guardadas.",
      () => applyImport(raw),
    );
  };

  const importFromFile = async () => {
    let raw: string | null = null;
    try {
      const { pickBackupFileContent } = await import("@/domain/backup-files");
      raw = await pickBackupFileContent();
    } catch {
      showAlert("Requiere rebuild", "Ejecuta npm run android:dev para activar importar archivo en este dispositivo.");
      return;
    }
    if (!raw) return;
    setPendingFileImport(raw);
    setImportText("");
    setShowAdvancedImport(true);
  };

  const importFromText = () => {
    if (!importText.trim()) return;
    confirmImport(importText);
  };

  const importFromPreview = () => {
    if (!previewSource.trim() || !importPreview?.valid) return;
    confirmImport(previewSource);
  };

  const clearPendingImport = () => {
    setPendingFileImport(null);
  };

  const exportRankingReport = async () => {
    const pool = getScoringPool(rentalOptions);
    const active = getActiveOptions(rentalOptions);
    if (active.length === 0) {
      showAlert("Sin opciones", "Añade alquileres activos para exportar un informe.");
      return;
    }
    const ranking = rankRentals(pool, search.priorities, getScoreContext(search));
    const html = buildRankingReportHtml(search, ranking);
    const result = await shareHtmlReport(html, "eligr-ranking");
    if (result === "unavailable") {
      showAlert("No disponible", "Tu dispositivo no permite compartir el informe.");
    } else if (result === "error") {
      showAlert("Error", "No se pudo exportar el informe. Inténtalo de nuevo.");
    }
  };

  const handleRemindersToggle = async (enabled: boolean) => {
    if (enabled) {
      const granted = await ensureVisitReminderPermissions();
      if (!granted) {
        showAlert(
          "Permiso necesario",
          "Activa las notificaciones de Eligr en los ajustes del móvil para usar recordatorios de visita.",
        );
        return;
      }
    }
    setVisitRemindersEnabled(enabled);
  };

  return (
    <Screen testID="premium-screen">
      <ScreenHeader
        eyebrow="MÁS"
        title="Tu espacio"
        description="Solo lo necesario para llevar tu búsqueda a tu manera."
      />

      {activeCount >= 2 && !chosenOption ? (
        <Card variant="accent" style={styles.planNudge} testID="premium-choose-nudge">
          <View style={styles.planCopy}>
            <Text variant="subtitle">¿Tienes una favorita?</Text>
            <Text variant="caption">Compárala antes de decidir.</Text>
          </View>
          <Button
            label="Comparar"
            icon="podium-outline"
            variant="secondary"
            onPress={() => router.push("/ranking")}
            testID="premium-go-ranking"
            style={styles.planAction}
          />
        </Card>
      ) : null}

      {chosenOption ? (
        <Card variant="accent" style={styles.planCard} testID="premium-chosen-card">
          <Text variant="subtitle">Tu elección</Text>
          <Text>{chosenOption.title}</Text>
          <Text variant="caption">{chosenOption.locationLabel}</Text>
          <Text variant="caption">Comparte el resumen con quien te ayude a decidir.</Text>
          <Button
            label="Resumen de decisión"
            icon="document-text-outline"
            onPress={() => router.push("/decision")}
            testID="premium-go-decision"
          />
        </Card>
      ) : null}

      <Card style={styles.settingsCard}>
        <SettingsRow
          icon="lock-closed-outline"
          title="Privacidad"
          detail="Tus datos se quedan en este dispositivo"
          onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
          testID="premium-privacy-link"
        />
        <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />
        <View style={styles.row}>
          <View style={styles.settingLeading}>
            <View style={[styles.settingIcon, { backgroundColor: colors.accentMuted }]}>
              <Ionicons name="notifications-outline" size={18} color={colors.accentDeep} />
            </View>
            <View style={styles.toggleCopy}>
              <Text variant="subtitle">Recordatorios</Text>
              <Text variant="caption">Para cerrar impresiones después de una visita.</Text>
            </View>
          </View>
          <Switch
            value={visitRemindersEnabled}
            onValueChange={handleRemindersToggle}
            trackColor={{ false: colors.border, true: colors.accentSoft }}
            thumbColor={visitRemindersEnabled ? colors.accentDeep : colors.surface}
          />
        </View>
        <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />
        <View style={styles.appearanceRow}>
          <View style={styles.settingLeading}>
            <View style={[styles.settingIcon, { backgroundColor: colors.accentMuted }]}>
              <Ionicons name="color-palette-outline" size={18} color={colors.accentDeep} />
            </View>
            <View style={styles.toggleCopy}>
              <Text variant="subtitle">Apariencia</Text>
              <Text variant="caption">{isDark ? "Modo oscuro activo" : "Modo claro activo"}</Text>
            </View>
          </View>
          <View style={styles.themeRow}>
            {(["system", "light", "dark"] as ThemeMode[]).map((mode) => (
              <Pressable
                key={mode}
                accessibilityRole="button"
                accessibilityState={{ selected: themeMode === mode }}
                accessibilityLabel={mode === "system" ? "Usar apariencia del sistema" : `Usar modo ${mode === "light" ? "claro" : "oscuro"}`}
                onPress={() => setThemeMode(mode)}
                style={[styles.themeChoice, { borderColor: themeMode === mode ? colors.accent : colors.border, backgroundColor: themeMode === mode ? colors.accentMuted : colors.surface }]}
              >
                <Text variant="caption" style={{ color: themeMode === mode ? colors.accentDeep : colors.textSecondary }}>
                  {mode === "system" ? "Auto" : mode === "light" ? "Claro" : "Oscuro"}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />
        <SettingsRow
          icon="document-text-outline"
          title="Informe de la búsqueda"
          detail="Comparte el ranking completo cuando lo necesites"
          onPress={exportRankingReport}
          testID="premium-export-report-button"
        />
        <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />
        <SettingsRow
          icon="chatbubble-ellipses-outline"
          title="Ayuda y comentarios"
          detail="Cuéntanos qué te resulta difícil o mejorable"
          onPress={() => void Linking.openURL(FEEDBACK_EMAIL_URL)}
          testID="premium-feedback-link"
        />
      </Card>

      <Card variant="muted" style={styles.dataHub} testID="premium-data-hub">
        <Text variant="subtitle">Datos y copia</Text>
        <Text variant="caption">Guarda una copia, pásala a otro móvil o comparte una búsqueda para decidir en conjunto.</Text>
        <Button
          label={showDataTools ? "Ocultar herramientas" : "Gestionar datos"}
          variant="secondary"
          icon="folder-open-outline"
          onPress={() => setShowDataTools((current) => !current)}
          testID="premium-data-tools-toggle"
        />
      </Card>

      {showDataTools ? (
        <>
      <Card variant="accent" testID="premium-collaboration-card">
        <Text variant="subtitle">Decidir en conjunto</Text>
        <Text>
          Comparte con pareja o compañero de piso. Verás dos ventanas de compartir: primero las instrucciones y después el
          backup.
        </Text>
        <View style={styles.steps}>
          <Text variant="caption">1. Tú envías invitación + backup (dos mensajes).</Text>
          <Text variant="caption">2. La otra persona: Más → Backup → «Combinar» → importar archivo o pegar JSON.</Text>
        </View>
        <Button
          label="Invitar (instrucciones + backup)"
          icon="people-outline"
          onPress={shareCollaborationInvite}
          testID="collaboration-invite-button"
        />
        <Button
          label="Compartir solo backup"
          variant="secondary"
          icon="share-outline"
          onPress={shareBackupWithPhotoNotice}
          testID="premium-share-backup-button"
        />
      </Card>

      <Card testID="premium-backup-card">
        <Text variant="subtitle">Backup</Text>
        <Text>Guarda o restaura tu búsqueda y opciones en este dispositivo u otro. Usa «Combinar» si importas el backup de otra persona.</Text>
        {photoCount > 0 ? (
          <Card variant="muted" style={styles.photoNotice}>
            <Text variant="subtitle">Las fotos no viajan en el backup</Text>
            <Text>
              Tienes {photoCount} foto{photoCount === 1 ? "" : "s"} guardada{photoCount === 1 ? "" : "s"} en este móvil.
              El JSON y el archivo solo incluyen texto y datos: al importar en otro dispositivo tendrás que volver a
              añadir las imágenes en cada opción.
            </Text>
          </Card>
        ) : null}
        <ImportModeChips value={importMode} onChange={setImportMode} />
        <Button
          label="Guardar archivo"
          variant="secondary"
          icon="document-outline"
          onPress={exportBackupFile}
          testID="premium-export-file-button"
        />
        <Button
          label="Compartir texto"
          variant="secondary"
          icon="share-outline"
          onPress={shareBackupWithPhotoNotice}
          testID="premium-share-text-button"
        />
        <Button
          label="Importar archivo"
          variant="secondary"
          icon="folder-open-outline"
          onPress={importFromFile}
          testID="premium-import-file-button"
        />
        <Button
          label={showAdvancedImport ? "Ocultar pegado manual" : "Pegar backup JSON"}
          variant="ghost"
          onPress={() => setShowAdvancedImport((current) => !current)}
          testID="import-paste-toggle"
        />
        {showAdvancedImport ? (
          <>
            <Input
              label="Backup JSON"
              value={importText}
              onChangeText={(value) => {
                setImportText(value);
                if (pendingFileImport) setPendingFileImport(null);
              }}
              placeholder='{"version":1,...}'
              multiline
              style={styles.importInput}
              testID="import-backup-input"
            />
            {importPreview ? <ImportPreviewCard preview={importPreview} fromFile={Boolean(pendingFileImport)} /> : null}
            {pendingFileImport ? (
              <Button label="Cancelar archivo" variant="ghost" onPress={clearPendingImport} />
            ) : (
              <Button
                label="Importar backup"
                variant="secondary"
                onPress={importFromText}
                disabled={!importText.trim() || !importPreview?.valid || importPreview.limitExceeded}
                testID="import-backup-button"
              />
            )}
            {pendingFileImport && importPreview?.valid ? (
              <Button
                label="Confirmar importación"
                variant="danger"
                icon="cloud-upload-outline"
                onPress={importFromPreview}
                disabled={importPreview.limitExceeded}
                testID="import-confirm-file-button"
              />
            ) : null}
          </>
        ) : null}
      </Card>

      <Card variant="muted">
        <Text variant="subtitle">Datos locales</Text>
        <Text>Todo se guarda en el dispositivo. Puedes restablecer la demo si quieres ver el ejemplo otra vez.</Text>
        <Button label="Restablecer demo" variant="danger" icon="refresh-outline" onPress={resetData} />
      </Card>
        </>
      ) : null}
    </Screen>
  );
}

function ImportPreviewCard({
  preview,
  fromFile,
}: {
  preview: ReturnType<typeof getBackupImportPreview>;
  fromFile: boolean;
}) {
  const { colors } = useThemeColors();

  if (!preview.valid) {
    return (
      <Card variant="muted" style={styles.previewCard}>
        <Text variant="subtitle">Backup no válido</Text>
        <Text variant="caption">El texto no es un backup exportado por Eligr.</Text>
      </Card>
    );
  }

  return (
    <Card variant="accent" style={styles.previewCard} testID="import-preview-card">
      <Text variant="subtitle">Vista previa del backup</Text>
      <Text>{fromFile ? "Archivo listo para importar." : "Revisa antes de confirmar."}</Text>
      <View style={styles.previewRow}>
        <Text variant="caption">Búsqueda</Text>
        <Text variant="subtitle">{preview.searchTitle}</Text>
      </View>
      <View style={styles.previewRow}>
        <Text variant="caption">Opciones</Text>
        <Text variant="subtitle">{preview.totalOptions} total · {preview.activeOptions} activas</Text>
      </View>
      {preview.photoCount > 0 ? (
        <Text variant="caption" style={{ color: colors.warning }}>
          Incluye {preview.photoCount} foto{preview.photoCount === 1 ? "" : "s"}. Las imágenes no se transfieren entre dispositivos; tendrás que volver a añadirlas.
        </Text>
      ) : null}
      {preview.hasChosenOption ? (
        <Text variant="caption">Incluye elección marcada en el backup.</Text>
      ) : null}
      {preview.mode === "merge" && preview.valid ? (
        <>
          <View style={styles.previewRow}>
            <Text variant="caption">Al combinar</Text>
            <Text variant="subtitle">
              +{preview.newOptions} nueva{preview.newOptions === 1 ? "" : "s"}
              {preview.updatedOptions > 0 ? ` · ${preview.updatedOptions} actualizada${preview.updatedOptions === 1 ? "" : "s"}` : ""}
            </Text>
          </View>
          <Text variant="caption">Quedarán {preview.resultingActive} opciones activas en total.</Text>
        </>
      ) : null}
    </Card>
  );
}

function SettingsRow({
  icon,
  title,
  detail,
  onPress,
  testID,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  detail: string;
  onPress: () => void;
  testID?: string;
}) {
  const { colors } = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.settingsRow, pressed && styles.settingsRowPressed]}
    >
      <View style={styles.settingLeading}>
        <View style={[styles.settingIcon, { backgroundColor: colors.accentMuted }]}>
          <Ionicons name={icon} size={18} color={colors.accentDeep} />
        </View>
        <View style={styles.toggleCopy}>
          <Text variant="subtitle">{title}</Text>
          <Text variant="caption">{detail}</Text>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={19} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
  },
  toggleCopy: {
    flex: 1,
    gap: 2,
  },
  settingsCard: { gap: spacing.md },
  settingsRow: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", minHeight: 52 },
  settingsRowPressed: { opacity: 0.66 },
  settingLeading: { alignItems: "center", flex: 1, flexDirection: "row", gap: spacing.md, minWidth: 0 },
  settingIcon: { alignItems: "center", borderRadius: 12, height: 38, justifyContent: "center", width: 38 },
  divider: { height: StyleSheet.hairlineWidth },
  appearanceRow: { gap: spacing.sm },
  planCard: {
    gap: spacing.md,
  },
  planNudge: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
  },
  planCopy: { flex: 1, gap: 2 },
  planAction: { minHeight: 42, paddingHorizontal: spacing.md },
  themeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  themeChoice: { borderRadius: 999, borderWidth: 1, paddingHorizontal: spacing.sm, paddingVertical: 6 },
  importInput: {
    minHeight: 96,
    textAlignVertical: "top",
  },
  previewCard: {
    gap: spacing.sm,
  },
  previewRow: {
    gap: spacing.xs,
  },
  photoNotice: {
    gap: spacing.sm,
  },
  dataHub: {
    gap: spacing.sm,
  },
  steps: {
    gap: spacing.xs,
  },
});
