import { Href, router } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { ChosenOptionCard } from "@/components/ChosenOptionCard";
import { EmptyState } from "@/components/EmptyState";
import { OnboardingModal } from "@/components/OnboardingModal";
import { RentalCard } from "@/components/RentalCard";
import { SearchNotebookHeader } from "@/components/SearchNotebookHeader";
import { SectionHeader } from "@/components/SectionHeader";
import { getDecisionHint } from "@/domain/decision-hints";
import { getActiveOptions, getDisplayRanking, getFilterCounts, ListFilter, listFilterLabels } from "@/domain/filters";
import { sortRankedList } from "@/domain/list-sort";
import { getPriorityProfile, PriorityProfileId } from "@/domain/priority-profiles";
import { isUsingSampleData } from "@/domain/sample-data";
import { useEligrStore } from "@/store/useEligrStore";
import { showDestructiveConfirm } from "@/utils/alert";
import { isE2eMode } from "@/utils/e2e";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { ColorPalette, spacing } from "@/ui/theme";
import { useThemeColors } from "@/ui/theme-context";

export default function RentalOptionsScreen() {
  const { colors } = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const search = useEligrStore((state) => state.search);
  const rentalOptions = useEligrStore((state) => state.rentalOptions);
  const appMeta = useEligrStore((state) => state.appMeta);
  const completeOnboarding = useEligrStore((state) => state.completeOnboarding);
  const dismissSampleBanner = useEligrStore((state) => state.dismissSampleBanner);
  const startFreshSearch = useEligrStore((state) => state.startFreshSearch);
  const updatePriorities = useEligrStore((state) => state.updatePriorities);
  const [filter, setFilter] = useState<ListFilter>("active");
  const [onboardingStep, setOnboardingStep] = useState(0);

  const filterCounts = useMemo(() => getFilterCounts(rentalOptions), [rentalOptions]);
  const ranking = useMemo(() => getDisplayRanking(rentalOptions, filter, search), [rentalOptions, filter, search]);
  const displayList = useMemo(() => sortRankedList(ranking, "score"), [ranking]);
  const activeCount = getActiveOptions(rentalOptions).length;
  const hint = useMemo(() => getDecisionHint(search, rentalOptions), [search, rentalOptions]);
  const chosenOption = rentalOptions.find((option) => option.id === appMeta.chosenOptionId);
  const showSampleBanner = isUsingSampleData(rentalOptions) && !appMeta.dismissedSampleBanner;
  const showOnboarding = !isE2eMode && appMeta.hasCompletedOnboarding === false;
  const showFilters = filterCounts.favorite > 0 || filterCounts.discarded > 0 || filter !== "active";
  const isEmpty = displayList.length === 0;

  const confirmFreshSearch = () => {
    showDestructiveConfirm(
      "Empezar mi búsqueda",
      "Se borrarán las opciones de ejemplo y empezarás con una búsqueda vacía.",
      startFreshSearch,
    );
  };

  const applyOnboardingProfile = (profileId: PriorityProfileId) => {
    updatePriorities(getPriorityProfile(profileId).priorities);
  };

  const openHint = () => {
    if (!hint) return;
    if (hint.actionRentalId) {
      router.push(`/rental/${hint.actionRentalId}/edit`);
      return;
    }
    if (hint.actionRoute) router.push(hint.actionRoute as Href);
  };

  return (
    <View style={styles.screenWrap}>
      <Screen testID="options-screen">
        <OnboardingModal
          visible={showOnboarding}
          step={onboardingStep}
          onNext={() => setOnboardingStep((step) => Math.min(step + 1, 1))}
          onComplete={completeOnboarding}
          onSkip={completeOnboarding}
          onStartFreshSearch={startFreshSearch}
          onApplyProfile={applyOnboardingProfile}
        />

        <SearchNotebookHeader
          search={search}
          rentalOptions={rentalOptions}
        />

        {showSampleBanner ? (
          <Card variant="muted" style={styles.demoStrip}>
            <View style={styles.demoCopy}>
              <Text variant="caption">ESTÁS EXPLORANDO UN EJEMPLO</Text>
              <Text variant="caption">Empieza tu búsqueda cuando quieras.</Text>
            </View>
            <QuietAction label="Usar mi búsqueda" onPress={confirmFreshSearch} testID="sample-banner-fresh" />
            <Pressable onPress={dismissSampleBanner} testID="sample-banner-dismiss">
              <Text variant="caption">Seguir viendo</Text>
            </Pressable>
          </Card>
        ) : null}

        {!showOnboarding && hint && !isEmpty ? (
          <Card variant="accent" style={styles.nextStep} testID="search-next-step">
            <View style={styles.nextCopy}>
              <Text variant="label">SIGUIENTE PASO</Text>
              <Text variant="caption">{hint.title}</Text>
            </View>
            <QuietAction label={hint.actionLabel ?? "Continuar"} onPress={openHint} />
          </Card>
        ) : null}

        {chosenOption ? <ChosenOptionCard option={chosenOption} compact /> : null}

        {!isEmpty ? (
          <>
            <View style={styles.listHeader}>
              <View style={styles.listHeaderTitle}>
                <SectionHeader
                  title="Tus opciones"
                  detail={`${displayList.length} ${displayList.length === 1 ? "activa" : "activas"}`}
                />
              </View>
              <View style={styles.headerActions}>
                {activeCount >= 2 ? <QuietAction label="Comparar" icon="podium-outline" onPress={() => router.push("/ranking")} testID="options-ranking-button" /> : null}
              </View>
            </View>
            {showFilters ? <FilterMenu value={filter} counts={filterCounts} onChange={setFilter} /> : null}
          </>
        ) : null}
        {isEmpty ? (
          <EmptyState
            testID={filter === "active" ? "options-empty-active" : "options-empty-all"}
            icon="home-outline"
            title={filter === "active" ? "Añade tu primera opción" : "No hay anuncios en esta vista"}
            body="Pega un anuncio, usa una captura o añade solo los datos básicos."
            actions={[
              { label: "Añadir anuncio", onPress: () => router.push("/rental/new"), icon: "add-outline", testID: "options-empty-paste" },
            ]}
          />
        ) : (
          <View style={styles.listArea}>
            <View style={styles.list}>
              {displayList.map(({ option, score }) => (
                <RentalCard
                  key={option.id}
                  option={option}
                  score={score}
                  maxBudget={search.maxBudget}
                  compact
                />
              ))}
            </View>
            <Button
              label="Añadir anuncio"
              icon="add-outline"
              onPress={() => router.push("/rental/new")}
              testID="options-add-button"
              style={styles.bottomAdd}
            />
          </View>
        )}
      </Screen>
    </View>
  );
}

function QuietAction({ label, onPress, icon, testID }: { label: string; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap; testID?: string }) {
  const { colors } = useThemeColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} testID={testID} style={({ pressed }) => [styles.quietAction, pressed && styles.quietActionPressed]}>
      <Text variant="caption" style={{ color: colors.accentDeep }}>{label}</Text>
      <Ionicons name={icon ?? "arrow-forward"} size={16} color={colors.accentDeep} />
    </Pressable>
  );
}

function FilterMenu({ value, counts, onChange }: { value: ListFilter; counts: Record<ListFilter, number>; onChange: (filter: ListFilter) => void }) {
  const { colors } = useThemeColors();
  const open = () => {
    Alert.alert("Mostrar anuncios", "Elige la vista que quieres consultar.", [
      ...(["active", "all", "favorite", "discarded"] as ListFilter[]).map((filter) => ({
        text: `${listFilterLabels[filter]} (${counts[filter]})`,
        onPress: () => onChange(filter),
      })),
      { text: "Cancelar", style: "cancel" },
    ]);
  };

  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Filtrar anuncios" onPress={open} testID="options-filter-menu" style={({ pressed }) => [styles.filterMenu, { borderColor: colors.border, backgroundColor: colors.surface }, pressed && styles.quietActionPressed]}>
      <Ionicons name="options-outline" size={16} color={colors.accentDeep} />
      <Text variant="caption" style={{ color: colors.accentDeep }}>Mostrando {listFilterLabels[value]} ({counts[value]})</Text>
    </Pressable>
  );
}

function createStyles(colors: ColorPalette) {
  return StyleSheet.create({
    screenWrap: { flex: 1 },
    demoStrip: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingVertical: spacing.sm },
    demoCopy: { flex: 1, gap: 2, minWidth: 150 },
    nextStep: { alignItems: "center", flexDirection: "row", gap: spacing.md, justifyContent: "space-between", paddingVertical: spacing.sm },
    nextCopy: { flex: 1, gap: 2 },
    listHeader: { alignItems: "flex-start", flexDirection: "row", gap: spacing.sm, justifyContent: "space-between" },
    listHeaderTitle: { flex: 1, minWidth: 0 },
    headerActions: { alignItems: "center", flexDirection: "row", minHeight: 32, paddingTop: 2 },
    listArea: { gap: spacing.lg },
    bottomAdd: { alignSelf: "center", minHeight: 50 },
    list: { gap: spacing.md },
  });
}

const styles = StyleSheet.create({
  quietAction: { alignItems: "center", flexDirection: "row", gap: spacing.xs, minHeight: 32, paddingHorizontal: spacing.xs },
  quietActionPressed: { opacity: 0.66 },
  filterMenu: { alignSelf: "flex-start", alignItems: "center", borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, flexDirection: "row", gap: spacing.xs, minHeight: 36, paddingHorizontal: spacing.sm },
});
