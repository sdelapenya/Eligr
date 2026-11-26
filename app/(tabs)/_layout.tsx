import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GuardedTabBarButton } from "@/components/GuardedTabBarButton";
import { EligrMark } from "@/components/EligrLogo";
import { radius } from "@/ui/theme";
import { useThemeColors } from "@/ui/theme-context";

type IconName = keyof typeof Ionicons.glyphMap;

const TAB_BAR_HEIGHT = 64;
const TAB_BAR_PADDING_BOTTOM = 6;

const tabTestIds: Record<string, string> = {
  index: "tab-options",
  priorities: "tab-priorities",
  ranking: "tab-compare",
  premium: "tab-premium",
};

const tabLabels: Record<string, string> = {
  index: "Mi búsqueda",
  priorities: "Criterios",
  ranking: "Comparar",
  premium: "Más",
};

const tabIcons: Record<string, { active: IconName; inactive: IconName }> = {
  index: { active: "home", inactive: "home-outline" },
  priorities: { active: "options", inactive: "options-outline" },
  ranking: { active: "git-compare", inactive: "git-compare-outline" },
  premium: { active: "ellipsis-horizontal", inactive: "ellipsis-horizontal-outline" },
};

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { colors } = useThemeColors();
  const bottomInset = Math.max(insets.bottom, 0);

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.accentDeep,
        tabBarInactiveTintColor: colors.muted,
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: {
          fontSize: 11,
          fontFamily: "DMSans_700Bold",
          fontWeight: "700",
          marginBottom: 2,
        },
        tabBarButton: (props) => {
          const { accessibilityState, style, ...rest } = props;
          const focused = accessibilityState?.selected;
          return (
            <GuardedTabBarButton
              {...rest}
              style={[
                style,
                {
                  borderRadius: radius.sm,
                  marginHorizontal: 2,
                  marginVertical: 2,
                  paddingVertical: 2,
                },
                focused
                  ? {
                      backgroundColor: "transparent",
                    }
                  : undefined,
              ]}
              testID={tabTestIds[route.name] ?? `tab-${route.name}`}
              accessibilityLabel={tabLabels[route.name] ?? route.name}
              routeName={route.name}
            />
          );
        },
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.borderLight,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: TAB_BAR_HEIGHT + bottomInset,
          paddingBottom: TAB_BAR_PADDING_BOTTOM + bottomInset,
          paddingTop: 8,
        },
        tabBarIcon: ({ color, size, focused }) => {
          if (route.name === "index" && focused) return <EligrMark size={Math.max(24, size)} />;
          const icon = tabIcons[route.name] ?? tabIcons.index;
          return <Ionicons name={focused ? icon.active : icon.inactive} color={color} size={size} />;
        },
      })}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Mi búsqueda",
        }}
      />
      <Tabs.Screen
        name="priorities"
        options={{
          title: "Criterios",
          href: null,
        }}
      />
      <Tabs.Screen
        name="ranking"
        options={{
          title: "Comparar",
        }}
      />
      <Tabs.Screen
        name="premium"
        options={{
          title: "Más",
        }}
      />
    </Tabs>
  );
}
