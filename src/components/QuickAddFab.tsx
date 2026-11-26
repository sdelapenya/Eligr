import { Ionicons } from "@expo/vector-icons";
import { useMemo } from "react";
import { Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { shadows, spacing } from "@/ui/theme";
import { useThemeColors } from "@/ui/theme-context";
import { Text } from "@/ui/Text";

type QuickAddFabProps = {
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
};

const TAB_BAR_CLEARANCE = 88;

export function QuickAddFab({ onPress, disabled, testID = "quick-add-fab" }: QuickAddFabProps) {
  const { colors } = useThemeColors();
  const insets = useSafeAreaInsets();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        fab: {
          alignItems: "center",
          backgroundColor: colors.accentDeep,
          borderRadius: 999,
          bottom: TAB_BAR_CLEARANCE + insets.bottom,
          flexDirection: "row",
          gap: spacing.sm,
          height: 54,
          justifyContent: "center",
          position: "absolute",
          right: spacing.lg,
          paddingHorizontal: spacing.lg,
          ...shadows.cardLifted,
        },
        pressed: {
          opacity: 0.88,
          transform: [{ scale: 0.96 }],
        },
        disabled: {
          opacity: 0.4,
        },
      }),
    [colors, insets.bottom],
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Añadir anuncio"
      accessibilityHint="Abre el asistente para añadir un alquiler"
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.fab, pressed && !disabled && styles.pressed, disabled && styles.disabled]}
    >
      <Ionicons name="add" size={23} color={colors.surface} />
      <Text variant="subtitle" style={{ color: colors.surface }}>Añadir anuncio</Text>
    </Pressable>
  );
}
