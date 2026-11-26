import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";

import { Text } from "@/ui/Text";
import { radius, spacing } from "@/ui/theme";
import { useThemeColors } from "@/ui/theme-context";

type ScreenHeaderProps = {
  eyebrow?: string;
  title: string;
  description?: string;
};

export function ScreenHeader({ eyebrow, title, description }: ScreenHeaderProps) {
  const { colors } = useThemeColors();

  return (
    <View style={styles.wrap}>
      <View style={styles.markerRow}>
        <View style={[styles.accentBar, { backgroundColor: colors.accent }]} />
        {eyebrow ? <Text variant="label" style={[styles.eyebrow, { color: colors.accentDeep }]}>{eyebrow}</Text> : null}
        <Ionicons name="leaf-outline" size={15} color={colors.accent} />
      </View>
      <Text variant="title">{title}</Text>
      {description ? <Text style={{ color: colors.textSecondary }}>{description}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xs,
  },
  markerRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xs,
  },
  accentBar: {
    borderRadius: radius.pill,
    height: 4,
    width: 36,
  },
  eyebrow: {
    flex: 1,
  },
});
