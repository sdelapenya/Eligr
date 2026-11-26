import { StyleSheet, View, ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Text } from "@/ui/Text";
import { spacing } from "@/ui/theme";
import { useThemeColors } from "@/ui/theme-context";

type EligrLogoProps = {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  style?: ViewStyle;
};

type EligrMarkProps = {
  size?: number;
};

const sizes = {
  sm: { mark: 32, icon: 16, title: 18, gap: spacing.sm },
  md: { mark: 44, icon: 22, title: 24, gap: spacing.md },
  lg: { mark: 56, icon: 28, title: 30, gap: spacing.md },
} as const;

export function EligrLogo({ size = "md", showTagline = false, style }: EligrLogoProps) {
  const { colors } = useThemeColors();
  const scale = sizes[size];

  return (
    <View style={[styles.wrap, { gap: scale.gap }, style]}>
      <EligrMark size={scale.mark} />
      <View style={styles.copy}>
        <Text style={[styles.title, { fontSize: scale.title, lineHeight: scale.title + 4, color: colors.accentDeep }]}>
          eligr
        </Text>
        {showTagline ? <Text variant="caption">Compara alquileres. Decide mejor.</Text> : null}
      </View>
    </View>
  );
}

/** The selected logo: one continuous home outline with verification integrated in its base. */
export function EligrMark({ size = 44 }: EligrMarkProps) {
  const { colors } = useThemeColors();

  return (
    <View style={[styles.mark, { height: size, width: size }]} accessible accessibilityLabel="Eligr verificado">
      <Svg width={size} height={size} viewBox="0 0 40 40" fill="none" accessibilityElementsHidden>
        <Path
          d="M7.5 18.1 19.8 6.8l12.7 11.5v13.3a2.6 2.6 0 0 1-2.6 2.6H10.1a2.6 2.6 0 0 1-2.6-2.6V18.1Z"
          stroke={colors.accentDeep}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="m14.2 23.1 3.6 3.7 8-8.2"
          stroke={colors.accentDeep}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    flexDirection: "row",
  },
  mark: {
    alignItems: "center",
    justifyContent: "center",
  },
  copy: {
    alignItems: "flex-start",
    gap: spacing.xs,
  },
  title: {
    fontWeight: "800",
    letterSpacing: -0.5,
  },
});
