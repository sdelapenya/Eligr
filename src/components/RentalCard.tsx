import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { memo, useMemo, useState } from "react";
import { Pressable, StyleSheet, View, Image } from "react-native";

import { getBudgetFit, getBudgetFitLabel } from "@/domain/budget";
import { isDiscarded } from "@/domain/filters";
import { statusLabels } from "@/domain/labels";
import { ScoreContribution } from "@/domain/score-breakdown";
import { getVisitChecklistSummary } from "@/domain/visit-checklist";
import { DEFAULT_COMMUTE_MINUTES, getMonthlyTotal, getMoveInCost, usesEstimatedCommute } from "@/domain/rental-costs";
import { RentalOption, RentalScore, RentalStatus } from "@/domain/types";
import { useEligrStore } from "@/store/useEligrStore";
import { openRentalDetail } from "@/utils/navigation";
import { showAlert } from "@/utils/alert";
import { RentalQuickActionsSheet } from "@/components/RentalQuickActionsSheet";
import { EligrMark } from "@/components/EligrLogo";
import { Badge } from "@/ui/Badge";
import { Card } from "@/ui/Card";
import { Text } from "@/ui/Text";
import { ColorPalette, radius, spacing } from "@/ui/theme";
import { useThemeColors } from "@/ui/theme-context";

export type RentalCardProps = {
  option: RentalOption;
  score: RentalScore;
  rank?: number;
  maxBudget?: number;
  scoreContributions?: ScoreContribution[];
  compact?: boolean;
};

function RentalCardComponent({ option, score, rank, maxBudget, scoreContributions, compact = false }: RentalCardProps) {
  const { colors } = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const setStatus = useEligrStore((state) => state.setStatus);
  const scoreTone = score.overallScore >= 75 ? colors.scoreHigh : score.overallScore >= 55 ? colors.scoreMid : colors.warning;
  const discarded = isDiscarded(option);
  const budgetFit = maxBudget != null && maxBudget > 0 ? getBudgetFit(option, maxBudget) : null;
  const estimatedCommute = usesEstimatedCommute(option);
  const [quickActionsVisible, setQuickActionsVisible] = useState(false);

  const applyQuickStatus = (status: RentalStatus) => {
    setQuickActionsVisible(false);
    if (setStatus(option.id, status)) return;
    showAlert("No se pudo actualizar", `No se ha podido cambiar el estado de «${option.title}». Inténtalo de nuevo.`);
  };

  if (compact) {
    const statusTone = option.status === "favorite" ? styles.statusFavorite : option.status === "visited" || option.status === "visit_planned" ? styles.statusVisit : styles.statusNew;
    const statusText = option.status === "favorite" ? "Finalista" : option.status === "visited" || option.status === "visit_planned" ? "Visita" : "Nuevo";
    const facts: { icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
      { icon: "home-outline", label: option.rentalType === "room" ? "Hab." : option.rentalType === "studio" ? "Estudio" : option.rentalType === "flat" ? "Piso" : "Vivienda" },
    ];
    if (option.bathroomType === "private") facts.push({ icon: "water-outline", label: "Propio" });
    if (option.bathroomType === "shared") facts.push({ icon: "water-outline", label: "Compartido" });
    if (option.size) facts.push({ icon: "resize-outline", label: `${option.size} m²` });
    const stage = getCandidateStage(option.status);

    return (
      <>
      <Card
        style={{
          ...styles.compactCard,
          ...(discarded ? styles.discarded : undefined),
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Abrir ${option.title}`}
          testID={`rental-card-${option.id}`}
          onPress={() => openRentalDetail(option.id)}
          onLongPress={() => setQuickActionsVisible(true)}
          delayLongPress={400}
          style={({ pressed }) => [styles.compactTapArea, pressed && styles.pressed]}
        >
            {option.photoUri ? (
              <Image source={{ uri: option.photoUri }} style={styles.compactThumb} resizeMode="cover" accessibilityIgnoresInvertColors />
            ) : (
              <View style={styles.placeholderThumb}>
                <EligrMark size={42} />
              </View>
            )}
            <View style={styles.compactCopy}>
              <View style={styles.compactTopRow}>
                <View style={[styles.statusPill, statusTone]}>
                  <View style={[styles.statusDot, option.status === "favorite" && styles.statusDotFavorite]} />
                  <Text variant="caption" style={[styles.statusText, option.status === "favorite" && styles.statusTextFavorite]}>{statusText}</Text>
                </View>
                {rank ? <Text variant="caption" style={styles.rankText}>#{rank}</Text> : null}
              </View>
              <Text variant="subtitle" numberOfLines={1}>{option.title}</Text>
              <Text variant="caption" numberOfLines={1} style={styles.location}>{option.locationLabel}</Text>
              <View style={styles.factRow}>
                {facts.map((fact) => (
                  <View key={fact.label} style={styles.fact}>
                    <Ionicons name={fact.icon} size={14} color={colors.muted} />
                    <Text variant="caption" style={styles.factLabel}>{fact.label}</Text>
                  </View>
                ))}
              </View>
              <View style={styles.compactFooter}>
                <Text variant="subtitle" style={styles.compactPrice}>{getMonthlyTotal(option)} €/mes</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.accentDeep} />
              </View>
              {!discarded ? <CandidateProgress stage={stage} /> : null}
            </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Gestionar ${option.title}`}
          hitSlop={8}
          onPress={() => setQuickActionsVisible(true)}
          style={({ pressed }) => [styles.quickMenu, pressed && styles.quickMenuPressed]}
          testID={`rental-card-actions-${option.id}`}
        >
          <Ionicons name="ellipsis-horizontal" size={21} color={colors.accentDeep} />
        </Pressable>
      </Card>
      <RentalQuickActionsSheet
        option={option}
        visible={quickActionsVisible}
        onClose={() => setQuickActionsVisible(false)}
        onViewDetails={() => {
          setQuickActionsVisible(false);
          openRentalDetail(option.id);
        }}
        onEdit={() => {
          setQuickActionsVisible(false);
          router.push(`/rental/${option.id}/edit`);
        }}
        onSetStatus={applyQuickStatus}
      />
      </>
    );
  }

  return (
    <Pressable
      testID={`rental-card-${option.id}`}
      onPress={() => openRentalDetail(option.id)}
    >
      {({ pressed }) => (
        <Card
          style={{
            ...(pressed ? styles.pressed : undefined),
            ...(discarded ? styles.discarded : undefined),
            ...(rank === 1 ? styles.topRank : undefined),
          }}
        >
          <View style={styles.header}>
            <View style={styles.titleWrap}>
              {option.photoUri ? (
                <Image source={{ uri: option.photoUri }} style={styles.thumb} resizeMode="cover" accessibilityIgnoresInvertColors />
              ) : null}
              {rank ? (
                <View style={[styles.rankBadge, rank === 1 && styles.rankBadgeTop]}>
                  <Text variant="caption" style={rank === 1 ? styles.rankBadgeTopText : undefined}>
                    #{rank}
                  </Text>
                </View>
              ) : null}
              <Text variant="subtitle" numberOfLines={2}>
                {option.title}
              </Text>
              <Text variant="caption">
                {option.locationLabel} · {statusLabels[option.status]} · {getVisitChecklistSummary(option.visitChecklist)}
              </Text>
            </View>
            <View style={[styles.scorePill, score.orientative && styles.scorePillOrientative, { backgroundColor: score.orientative ? colors.inkSoft : scoreTone }]}>
              <Text variant="caption" style={score.orientative ? styles.scoreLabelMuted : styles.scoreLabel}>
                {score.orientative ? "Orientativo" : "Puntos"}
              </Text>
              <Text variant="subtitle" style={score.orientative ? styles.scoreTextMuted : styles.scoreText}>
                {score.orientative ? "—" : score.overallScore}
              </Text>
            </View>
          </View>
          <View style={styles.priceBand}>
            <View style={styles.priceMain}>
              <Text variant="label" style={styles.priceLabel}>COSTE MENSUAL</Text>
              <Text style={styles.priceValue}>{getMonthlyTotal(option)} €/mes</Text>
            </View>
            <View style={styles.entryCost}>
              <Text variant="caption" style={styles.entryLabel}>Entrada estimada</Text>
              <Text variant="subtitle">{getMoveInCost(option)} €</Text>
            </View>
          </View>
          <View style={styles.metaGrid}>
            <Metric
              colors={colors}
              icon="train-outline"
              label={estimatedCommute ? `~${DEFAULT_COMMUTE_MINUTES} min est.` : `${option.commuteMinutes} min`}
            />
          </View>
          <View style={styles.badges}>
            {estimatedCommute ? <Badge label="Trayecto estimado" tone="warning" /> : null}
            {budgetFit === "over" ? <Badge label={getBudgetFitLabel(budgetFit)} tone="warning" /> : null}
            {discarded ? <Badge label="Descartado" tone="neutral" /> : null}
            {!compact
              ? score.badges.map((badge) => (
                  <Badge
                    key={badge}
                    label={badge}
                    tone={badge === "Revisar" ? "warning" : badge === "Orientativo" ? "neutral" : "good"}
                  />
                ))
              : score.badges.includes("Revisar") ? (
                  <Badge label="Revisar" tone="warning" />
                ) : null}
          </View>
          {!compact && scoreContributions && scoreContributions.length > 0 ? (
            <View style={styles.contributions}>
              <Text variant="caption">Top criterios</Text>
              <View style={styles.contributionRow}>
                {scoreContributions.map((item) => (
                  <Badge key={item.key} label={`${item.label} +${item.weightedPoints}`} tone="neutral" />
                ))}
              </View>
            </View>
          ) : null}
          {!compact ? <Text numberOfLines={3}>{score.explanation}</Text> : null}
          {!compact ? (
            <View style={styles.footer}>
              <Text variant="caption">Ver detalle</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.muted} />
            </View>
          ) : null}
        </Card>
      )}
    </Pressable>
  );
}

function getCandidateStage(status: RentalStatus) {
  if (status === "favorite") return 2;
  if (status === "visit_planned" || status === "visited") return 1;
  return 0;
}

function CandidateProgress({ stage }: { stage: number }) {
  const { colors } = useThemeColors();
  return (
    <View accessibilityLabel={`Progreso: ${stage === 2 ? "finalista" : stage === 1 ? "visita" : "nueva candidata"}`} style={styles.progress}>
      {[0, 1, 2].map((index) => (
        <View key={index} style={styles.progressItem}>
          {index > 0 ? <View style={[styles.progressLine, { backgroundColor: index <= stage ? colors.accent : colors.border }]} /> : null}
          <View style={[styles.progressDot, { backgroundColor: index <= stage ? colors.accent : colors.surface, borderColor: index <= stage ? colors.accent : colors.border }]}>
            {index === 2 && stage === 2 ? <Ionicons name="star" size={8} color={colors.surface} /> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

function Metric({
  colors,
  icon,
  label,
}: {
  colors: ColorPalette;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
}) {
  return (
    <View
      style={{
        alignItems: "center",
        backgroundColor: colors.surfaceMuted,
        borderColor: colors.borderLight,
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: radius.sm,
        flexDirection: "row",
        gap: spacing.xs,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.sm,
      }}
    >
      <Ionicons name={icon} size={15} color={colors.accent} />
      <Text variant="caption" style={{ color: colors.text }}>
        {label}
      </Text>
    </View>
  );
}

function createStyles(colors: ColorPalette) {
  return StyleSheet.create({
    pressed: {
      opacity: 0.82,
      transform: [{ scale: 0.995 }],
    },
    discarded: {
      opacity: 0.72,
    },
    topRank: {
      borderColor: colors.accentSoft,
      borderWidth: 1,
    },
    rankBadge: {
      alignSelf: "flex-start",
      backgroundColor: colors.surfaceMuted,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
    },
    rankBadgeTop: {
      backgroundColor: colors.accentMuted,
    },
    rankBadgeTopText: {
      color: colors.accentDeep,
    },
    header: {
      alignItems: "flex-start",
      flexDirection: "row",
      gap: spacing.md,
      justifyContent: "space-between",
    },
    titleWrap: {
      flex: 1,
      gap: spacing.xs,
    },
    thumb: {
      borderRadius: radius.sm,
      height: 56,
      marginBottom: spacing.xs,
      width: 56,
    },
    scorePill: {
      alignItems: "center",
      borderRadius: radius.sm,
      justifyContent: "center",
      minHeight: 52,
      minWidth: 58,
      paddingHorizontal: spacing.sm,
    },
    scorePillOrientative: {
      borderColor: colors.border,
      borderWidth: StyleSheet.hairlineWidth,
    },
    compactCard: {
      alignItems: "stretch",
      flexDirection: "row",
      minHeight: 124,
      padding: spacing.sm,
    },
    compactTapArea: {
      alignItems: "stretch",
      flex: 1,
      flexDirection: "row",
      gap: spacing.md,
      minWidth: 0,
    },
    compactThumb: {
      borderRadius: radius.md,
      height: 108,
      width: 82,
    },
    placeholderThumb: {
      alignItems: "center",
      backgroundColor: colors.accentMuted,
      borderColor: colors.accentSoft,
      borderRadius: radius.md,
      borderWidth: 1,
      gap: spacing.sm,
      height: 108,
      justifyContent: "center",
      width: 82,
    },
    compactCopy: {
      flex: 1,
      gap: 4,
      justifyContent: "space-between",
      minWidth: 0,
    },
    quickMenu: {
      alignItems: "center",
      height: 36,
      justifyContent: "center",
      marginLeft: spacing.xs,
      width: 32,
    },
    quickMenuPressed: { opacity: 0.58 },
    compactTopRow: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
    },
    statusPill: {
      alignItems: "center",
      borderRadius: radius.pill,
      flexDirection: "row",
      gap: 5,
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
    },
    statusNew: { backgroundColor: colors.accentMuted },
    statusVisit: { backgroundColor: colors.warningSoft },
    statusFavorite: { backgroundColor: colors.accentDeep },
    statusDot: { backgroundColor: colors.accent, borderRadius: 4, height: 7, width: 7 },
    statusDotFavorite: { backgroundColor: colors.surface },
    statusText: { color: colors.accentDeep },
    statusTextFavorite: { color: colors.surface },
    rankText: { color: colors.muted },
    location: { color: colors.muted },
    factRow: {
      alignItems: "center",
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
    },
    fact: { alignItems: "center", flexDirection: "row", gap: 3 },
    factLabel: { color: colors.textSecondary },
    compactFooter: {
      alignItems: "center",
      flexDirection: "row",
      gap: spacing.xs,
      justifyContent: "space-between",
    },
    compactPrice: { color: colors.accentDeep },
    priceBand: {
      alignItems: "center",
      backgroundColor: colors.accentMuted,
      borderColor: colors.accentSoft,
      borderRadius: radius.md,
      borderWidth: 1,
      flexDirection: "row",
      justifyContent: "space-between",
      padding: spacing.md,
    },
    priceMain: {
      gap: 2,
    },
    priceLabel: {
      color: colors.accentDeep,
      fontSize: 10,
    },
    priceValue: {
      color: colors.accentDeep,
      fontFamily: "DMSans_700Bold",
      fontSize: 22,
      fontWeight: "800",
      letterSpacing: -0.5,
      lineHeight: 27,
    },
    entryCost: {
      alignItems: "flex-end",
      gap: 2,
    },
    entryLabel: {
      color: colors.muted,
    },
    scoreLabel: {
      color: "rgba(255,255,255,0.82)",
      fontSize: 10,
    },
    scoreLabelMuted: {
      color: colors.muted,
      fontSize: 10,
    },
    scoreText: {
      color: colors.surface,
    },
    scoreTextMuted: {
      color: colors.text,
    },
    metaGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
    },
    badges: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
    },
    contributions: {
      gap: spacing.xs,
    },
    contributionRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
    },
    footer: {
      alignItems: "center",
      flexDirection: "row",
      gap: spacing.xs,
      justifyContent: "flex-end",
    },
  });
}

const styles = StyleSheet.create({
  progress: { alignItems: "center", flexDirection: "row", marginTop: 1 },
  progressItem: { alignItems: "center", flexDirection: "row" },
  progressLine: { height: 2, width: 18 },
  progressDot: { alignItems: "center", borderRadius: 6, borderWidth: 1, height: 11, justifyContent: "center", width: 11 },
});

export const RentalCard = memo(RentalCardComponent);
