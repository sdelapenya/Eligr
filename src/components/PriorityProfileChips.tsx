import { Ionicons } from "@expo/vector-icons";
import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { PriorityProfileId, priorityProfiles } from "@/domain/priority-profiles";
import { Text } from "@/ui/Text";
import { ColorPalette, radius, spacing } from "@/ui/theme";
import { useThemeColors } from "@/ui/theme-context";

type PriorityProfileChipsProps = {
  value: PriorityProfileId;
  onChange: (id: PriorityProfileId) => void;
  compact?: boolean;
};

export function PriorityProfileChips({ value, onChange, compact = false }: PriorityProfileChipsProps) {
  const { colors } = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.wrap}>
      {!compact ? <Text variant="caption">Plantilla de prioridades</Text> : null}
      <View style={styles.grid}>
        {priorityProfiles.map((profile) => {
          const selected = value === profile.id;
          return (
            <Pressable
              key={profile.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${profile.label}. ${profile.description}`}
              onPress={() => onChange(profile.id)}
              style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.chipPressed]}
              testID={`priority-profile-${profile.id}`}
            >
              <View style={[styles.iconTile, { backgroundColor: selected ? colors.accentSoft : colors.surfaceMuted }]}>
                <Ionicons name={profile.icon} size={18} color={selected ? colors.accentDeep : colors.muted} />
              </View>
              <View style={styles.chipCopy}>
                <Text variant="caption" style={selected ? styles.chipLabelSelected : styles.chipLabel}>
                  {profile.label}
                </Text>
                <Text variant="caption" numberOfLines={1} style={styles.chipDetail}>
                  {profile.id === "balanced" ? "Un buen punto de partida" : profile.description}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {!compact ? (
        <Text variant="caption" style={styles.hint}>
          {priorityProfiles.find((profile) => profile.id === value)?.description}
        </Text>
      ) : null}
    </View>
  );
}

function createStyles(colors: ColorPalette) {
  return StyleSheet.create({
    wrap: {
      gap: spacing.sm,
    },
    grid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
    },
    chip: {
      alignItems: "center",
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      flexDirection: "row",
      gap: spacing.xs,
      minHeight: 64,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      width: "48%",
    },
    chipSelected: {
      backgroundColor: colors.accentMuted,
      borderColor: colors.accent,
      borderWidth: 1,
    },
    chipPressed: { opacity: 0.72 },
    iconTile: {
      alignItems: "center",
      borderRadius: radius.sm,
      height: 34,
      justifyContent: "center",
      width: 34,
    },
    chipCopy: { flex: 1, gap: 1, minWidth: 0 },
    chipLabel: {
      color: colors.textSecondary,
    },
    chipLabelSelected: {
      color: colors.accentDeep,
      fontWeight: "700",
    },
    chipDetail: { color: colors.muted, fontSize: 10, lineHeight: 13 },
    hint: {
      color: colors.muted,
    },
  });
}
