import Slider from "@react-native-community/slider";
import { Ionicons } from "@expo/vector-icons";
import { usePreventRemove } from "@react-navigation/native";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BackHandler, Pressable, StyleSheet, View } from "react-native";

import { EmptyState } from "@/components/EmptyState";
import { PriorityProfileChips } from "@/components/PriorityProfileChips";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SectionHeader } from "@/components/SectionHeader";
import { getActiveOptions } from "@/domain/filters";
import { priorityLabels } from "@/domain/labels";
import { priorityHelpText } from "@/domain/priority-help";
import { priorityGroups } from "@/domain/priority-groups";
import { getPriorityProfile, PriorityProfileId } from "@/domain/priority-profiles";
import { defaultPriorities } from "@/domain/seed";
import { getScoreContext } from "@/domain/score-context";
import { rankRentals } from "@/domain/scoring";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { PriorityKey } from "@/domain/types";
import { usePrioritiesUiStore } from "@/store/prioritiesUiStore";
import { useEligrStore } from "@/store/useEligrStore";
import { showToast } from "@/store/toastStore";
import { confirmPrioritiesLeave } from "@/utils/priorities-guard";
import { openRentalDetail } from "@/utils/navigation";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { spacing } from "@/ui/theme";
import { useThemeColors } from "@/ui/theme-context";

const priorityOrder: PriorityKey[] = [
  "price",
  "moveInCost",
  "commute",
  "location",
  "safety",
  "roomQuality",
  "privacy",
  "billsIncluded",
  "availability",
  "personalFeeling",
];

export default function PrioritiesScreen() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { colors } = useThemeColors();
  const search = useEligrStore((state) => state.search);
  const rentalOptions = useEligrStore((state) => state.rentalOptions);
  const activeOptions = getActiveOptions(rentalOptions);
  const savedPriorities = search.priorities;
  const updatePriorities = useEligrStore((state) => state.updatePriorities);
  const setPrioritiesUi = usePrioritiesUiStore((state) => state.setPrioritiesUi);
  const clearPrioritiesUi = usePrioritiesUiStore((state) => state.clearPrioritiesUi);
  const [draft, setDraft] = useState(savedPriorities);
  const [profileId, setProfileId] = useState<PriorityProfileId>("balanced");
  const [showAllCriteria, setShowAllCriteria] = useState(false);
  const debouncedDraft = useDebouncedValue(draft, 350);
  const isDirty = useMemo(
    () => priorityOrder.some((key) => draft[key] !== savedPriorities[key]),
    [draft, savedPriorities],
  );

  useEffect(() => {
    setDraft(savedPriorities);
  }, [savedPriorities]);

  useEffect(() => {
    setPrioritiesUi(draft, isDirty);
  }, [draft, isDirty, setPrioritiesUi]);

  useEffect(() => () => clearPrioritiesUi(), [clearPrioritiesUi]);

  const returnToOrigin = useCallback(() => {
    // Criterios lives in the tab navigator but is intentionally hidden from
    // the tab bar. Its tab history can resolve to Inicio instead of the screen
    // that opened it, so return explicitly to the declared origin.
    router.replace(from === "search-edit" ? "/search/edit" : "/ranking");
  }, [from]);

  usePreventRemove(isDirty, () => {
    confirmPrioritiesLeave(returnToOrigin);
  });

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      confirmPrioritiesLeave(returnToOrigin);
      return true;
    });
    return () => subscription.remove();
  }, [returnToOrigin]);

  const openPreviewDetail = (rentalId: string) => {
    confirmPrioritiesLeave(() => openRentalDetail(rentalId));
  };

  const strongest = useMemo(
    () => [...priorityOrder].sort((a, b) => debouncedDraft[b] - debouncedDraft[a]).slice(0, 3),
    [debouncedDraft],
  );
  const previewRanking = useMemo(() => {
    const pool = getActiveOptions(rentalOptions);
    if (pool.length === 0) return [];
    return rankRentals(pool, debouncedDraft, getScoreContext(search)).slice(0, 3);
  }, [debouncedDraft, rentalOptions, search]);
  const update = (key: PriorityKey, value: number) => {
    setDraft((current) => ({ ...current, [key]: Math.round(value) }));
  };

  const saveDraft = () => {
    updatePriorities(draft);
    clearPrioritiesUi();
    showToast(
      activeOptions.length >= 2
        ? "Prioridades guardadas. El ranking ya refleja estos pesos."
        : "Prioridades guardadas",
    );
  };

  const applyProfile = (id: PriorityProfileId) => {
    setProfileId(id);
    setDraft(getPriorityProfile(id).priorities);
  };

  return (
    <Screen
      testID="priorities-screen"
      footer={isDirty ? (
        <View style={styles.footer}>
          <Button
            label="Guardar"
            icon="checkmark-outline"
            onPress={saveDraft}
            style={styles.saveButton}
            testID="priorities-save-button"
          />
        </View>
      ) : undefined}
    >
      <ScreenHeader
        eyebrow="CRITERIOS"
        title="Ajusta lo que más importa"
        description="Empieza con una plantilla y cambia solo lo necesario."
      />
      <Button
        label={from === "search-edit" ? "Volver a la búsqueda" : "Volver a comparación"}
        variant="ghost"
        icon="arrow-back-outline"
        onPress={() => confirmPrioritiesLeave(returnToOrigin)}
        style={styles.backButton}
        testID="priorities-back"
      />

      <Card variant="accent" style={styles.profileCard} testID="priorities-profile-card">
        <Text variant="subtitle">Elige una base</Text>
        <PriorityProfileChips value={profileId} onChange={applyProfile} compact />
        {isDirty ? (
          <Button
            label="Restablecer"
            icon="refresh-outline"
            variant="secondary"
            onPress={() => {
              setProfileId("balanced");
              setDraft(defaultPriorities);
            }}
            style={styles.resetButton}
            testID="priorities-reset-button"
          />
        ) : null}
      </Card>

      {activeOptions.length === 0 ? (
        <EmptyState
          testID="priorities-empty"
          title="Sin opciones activas"
          body="Añade alquileres para ver cómo cambia el ranking al mover los pesos."
          actions={[
            {
              label: "Añadir opción",
              onPress: () => router.push("/rental/new"),
              icon: "add-outline",
              testID: "priorities-empty-add",
            },
          ]}
        />
      ) : null}

      <SectionHeader title="Ajustes principales" detail="Cambia solo lo que afecte de verdad a tu decisión." />

      <View style={styles.list}>
        {strongest.map((key) => (
          <PrioritySlider
            key={key}
            label={priorityLabels[key]}
            helpText={priorityHelpText[key]}
            value={draft[key]}
            onChange={(value) => update(key, value)}
          />
        ))}
      </View>

      {previewRanking.length > 0 ? (
        <Card variant="muted" style={styles.previewCard} testID="priorities-preview">
          <Text variant="label">AHORA DESTACA</Text>
          <Pressable accessibilityRole="button" onPress={() => openPreviewDetail(previewRanking[0].option.id)} testID="priorities-preview-row-1">
            <Text variant="subtitle">{previewRanking[0].option.title}</Text>
            <Text variant="caption">{previewRanking[0].score.overallScore}/100 · Ver por qué</Text>
          </Pressable>
          {activeOptions.length >= 2 ? (
            <Pressable onPress={() => router.push("/ranking")} testID="priorities-preview-ranking-link">
              <Text variant="caption">Ver comparación completa →</Text>
            </Pressable>
          ) : null}
        </Card>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showAllCriteria }}
        onPress={() => setShowAllCriteria((current) => !current)}
        style={[styles.advancedToggle, { borderColor: colors.border, backgroundColor: colors.surface }]}
        testID="priorities-advanced-toggle"
      >
        <View style={styles.advancedCopy}>
          <Text variant="subtitle">{showAllCriteria ? "Ver solo lo importante" : "Ajustar en detalle"}</Text>
          <Text variant="caption">{showAllCriteria ? "Oculta los ajustes secundarios." : "Solo si lo necesitas."}</Text>
        </View>
        <Ionicons name={showAllCriteria ? "chevron-up" : "chevron-down"} size={20} color={colors.accentDeep} />
      </Pressable>

      {showAllCriteria
        ? priorityGroups.map((group) => {
            const secondaryKeys = group.keys.filter((key) => !strongest.includes(key));
            if (secondaryKeys.length === 0) return null;
            return (
              <View key={group.title} style={styles.group}>
                <Text variant="label">{group.title}</Text>
                <View style={styles.list}>
                  {secondaryKeys.map((key) => (
                    <PrioritySlider
                      key={key}
                      label={priorityLabels[key]}
                      helpText={priorityHelpText[key]}
                      value={draft[key]}
                      onChange={(value) => update(key, value)}
                    />
                  ))}
                </View>
              </View>
            );
          })
        : null}
    </Screen>
  );
}

function PrioritySlider({
  label,
  helpText,
  value,
  onChange,
}: {
  label: string;
  helpText: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const { colors } = useThemeColors();

  return (
    <Card variant="muted">
      <View style={styles.row}>
        <Text variant="subtitle">{label}</Text>
        <View style={[styles.valuePill, { backgroundColor: colors.accentSoft }]}>
          <Text variant="subtitle">{value}</Text>
        </View>
      </View>
      <Text variant="caption">{helpText}</Text>
      <Slider
        minimumValue={0}
        maximumValue={10}
        step={1}
        value={value}
        minimumTrackTintColor={colors.accent}
        maximumTrackTintColor={colors.border}
        thumbTintColor={colors.accentDeep}
        onValueChange={onChange}
        accessibilityLabel={`${label}, peso ${value}`}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    gap: spacing.sm,
  },
  group: {
    gap: spacing.sm,
  },
  list: {
    gap: spacing.md,
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  valuePill: {
    borderRadius: 8,
    minWidth: 36,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    alignItems: "center",
  },
  footer: {
    alignItems: "stretch",
  },
  saveButton: { width: "100%" },
  backButton: { alignSelf: "flex-start" },
  previewRow: {
    paddingVertical: spacing.xs,
  },
  resetButton: { alignSelf: "flex-start", minHeight: 40, paddingHorizontal: spacing.md },
  previewCard: { gap: spacing.xs },
  advancedToggle: {
    alignItems: "center",
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  advancedCopy: { flex: 1, gap: 2 },
});
