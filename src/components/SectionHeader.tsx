import { StyleSheet, View } from "react-native";

import { Text } from "@/ui/Text";
import { radius, spacing } from "@/ui/theme";
import { useThemeColors } from "@/ui/theme-context";

export function SectionHeader({ title, detail }: { title: string; detail?: string }) {
  const { colors } = useThemeColors();

  return (
    <View style={styles.row}>
      <View style={[styles.marker, { backgroundColor: colors.accent }]} />
      <View style={styles.wrap}>
        <Text variant="label" style={{ color: colors.accentDeep }}>{title}</Text>
        {detail ? <Text variant="caption">{detail}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: "stretch",
    flexDirection: "row",
    gap: spacing.sm,
  },
  marker: {
    borderRadius: radius.pill,
    width: 4,
  },
  wrap: {
    flex: 1,
    gap: spacing.xs,
  },
});
