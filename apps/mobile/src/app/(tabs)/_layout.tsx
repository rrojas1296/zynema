import { Tabs } from "expo-router";
import { PlatformPressable } from "expo-router/react-navigation";
import { Clapperboard, Film, House, Search, UserRound } from "lucide-react-native";
import { StyleSheet, useWindowDimensions, View, type ColorValue } from "react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/hooks/use-theme";

function tabIcon(Icon: typeof House, activeColor: ColorValue) {
  return ({
    color,
    focused,
    size,
  }: {
    color: ColorValue | null;
    focused: boolean;
    size: number;
  }) => (
    <View aria-hidden className="h-7 w-11 items-center justify-center">
      <Icon color={focused ? activeColor : (color ?? undefined)} size={Math.min(size, 22)} />
    </View>
  );
}

const BAR_HEIGHT = 60;
const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    backgroundColor: "transparent",
    borderTopWidth: 0,
    elevation: 0,
    paddingHorizontal: 4,
    paddingTop: 4,
  },
  tabButton: { paddingHorizontal: 2 },
  surface: {
    ...StyleSheet.absoluteFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: BAR_HEIGHT / 2,
    boxShadow: "0px 4px 16px rgba(0, 0, 0, 0.24)",
  },
});

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const bottomGap = insets.bottom + 10;
  const marginHorizontal = Math.max(16 + Math.max(insets.left, insets.right), (width - 480) / 2);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.foreground,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: [
          styles.bar,
          { height: BAR_HEIGHT + bottomGap, marginHorizontal, paddingBottom: bottomGap + 4 },
        ],
        tabBarBackground: () => (
          <View
            style={[
              styles.surface,
              { bottom: bottomGap, backgroundColor: colors.card, borderColor: colors.border },
            ]}
          />
        ),
        tabBarButton: ({ style, ...props }) => (
          <PlatformPressable
            {...props}
            style={[style, styles.tabButton]}
            pressColor="transparent"
          />
        ),
        tabBarLabelPosition: "below-icon",
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: t("tabs.home"),
          tabBarIcon: tabIcon(House, colors.primary),
        }}
      />
      <Tabs.Screen
        name="movies"
        options={{
          title: t("tabs.movies"),
          tabBarIcon: tabIcon(Film, colors.primary),
        }}
      />
      <Tabs.Screen
        name="shows"
        options={{
          title: t("tabs.shows"),
          tabBarIcon: tabIcon(Clapperboard, colors.primary),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: t("tabs.search"),
          tabBarIcon: tabIcon(Search, colors.primary),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("tabs.profile"),
          tabBarIcon: tabIcon(UserRound, colors.primary),
        }}
      />
    </Tabs>
  );
}
