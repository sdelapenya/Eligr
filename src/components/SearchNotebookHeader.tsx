import { Ionicons } from "@expo/vector-icons";
import { useMemo } from "react";
import { Image, StyleSheet, View } from "react-native";

import { EligrLogo } from "@/components/EligrLogo";
import { RentalOption, RentalSearch } from "@/domain/types";
import { Text } from "@/ui/Text";
import { ColorPalette, radius, spacing } from "@/ui/theme";
import { useThemeColors } from "@/ui/theme-context";

type SearchNotebookHeaderProps = {
  search: RentalSearch;
  rentalOptions: RentalOption[];
};

export function SearchNotebookHeader({ search, rentalOptions }: SearchNotebookHeaderProps) {
  const { colors } = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const activeOptions = rentalOptions.filter((option) => option.status !== "discarded");
  const location = [search.city, search.area].filter((value) => value && value !== "Por definir").join(" · ");
  const hasCandidates = activeOptions.length > 0;
  const summary = hasCandidates
    ? [location, `${activeOptions.length} ${activeOptions.length === 1 ? "candidata" : "candidatas"}`].filter(Boolean).join(" · ")
    : location || "Añade tu primera opción cuando quieras";
  const notebookLabel = hasCandidates
    ? `${activeOptions.length} ${activeOptions.length === 1 ? "opción" : "opciones"}`
    : "Tu búsqueda empieza aquí";
  return (
    <View style={styles.wrap}>
      <View style={styles.copyArea}>
        <View style={styles.brandRow}>
          <View style={styles.brandSpacer} />
          <EligrLogo size="sm" />
          <View style={styles.brandSpacer} />
        </View>

        <View style={styles.titleCopy}>
          <Text variant="title" style={styles.title}>Mi búsqueda</Text>
          <Text variant="caption" style={styles.subtitle}>{summary}</Text>
        </View>
      </View>

      <View style={styles.illustrationWrap}>
        <Image
          source={require("../../assets/illustrations/search-neighborhood-v1.png")}
          style={styles.illustration}
          resizeMode="cover"
          accessibilityLabel="Barrio ilustrado"
          accessibilityIgnoresInvertColors
        />
        <View style={styles.paperLabel}>
          <Ionicons name={hasCandidates ? "leaf-outline" : "sparkles-outline"} size={15} color={colors.accentDeep} />
          <Text variant="caption" style={styles.paperLabelText}>{notebookLabel}</Text>
        </View>
      </View>
    </View>
  );
}

function createStyles(colors: ColorPalette) {
  return StyleSheet.create({
    wrap: { backgroundColor: colors.surface, borderColor: colors.borderLight, borderRadius: radius.lg + 4, borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
    copyArea: { gap: spacing.xs, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
    brandRow: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
    brandSpacer: { width: 42 },
    titleCopy: { gap: 2 },
    title: { letterSpacing: -0.55 },
    subtitle: { color: colors.muted },
    illustrationWrap: { height: 108, overflow: "hidden", position: "relative" },
    illustration: { height: "100%", width: "100%" },
    paperLabel: { alignItems: "center", backgroundColor: colors.backgroundElevated, borderColor: colors.border, borderRadius: radius.sm, borderWidth: StyleSheet.hairlineWidth, bottom: spacing.xs, flexDirection: "row", gap: spacing.xs, left: spacing.md, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, position: "absolute", ...{
      shadowColor: colors.text,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 5,
      elevation: 2,
    } },
    paperLabelText: { color: colors.accentDeep },
  });
}
