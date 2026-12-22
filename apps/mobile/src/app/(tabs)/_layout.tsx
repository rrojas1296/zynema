import { LinearGradient } from "expo-linear-gradient";
import { Tabs } from "expo-router";
import { PlatformPressable } from "expo-router/react-navigation";
import { Clapperboard, Film, House, Search, UserRound } from "lucide-react-native";
import { StyleSheet, useWindowDimensions, View, type ColorValue } from "react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { mobileGradients } from "@/constants/design-tokens";
import { SurfaceGradient } from "@/components/ui/gradient-surface";

const dock = {
  border: "#303641",
  active: "#F4F4F6",
  inactive: "#AFB1BB",
  indicator: "#20242C",
  indicatorBorder: "#A7A8B1",
} as const;

function tabIcon(Icon: typeof House) {
  return ({
    color,
    focused,
    size,
  }: {
    color: ColorValue | null;
    focused: boolean;
    size: number;
  }) => (
    <View aria-hidden style={[styles.iconPill, focused && styles.activePill]}>
      {focused ? <SurfaceGradient selected radius={15} /> : null}
      <Icon
        color={color ?? undefined}
        size={Math.min(size, 21)}
        strokeWidth={focused ? 2.5 : 1.8}
      />
    </View>
  );
}

const BAR_HEIGHT = 68;
const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    backgroundColor: "transparent",
    borderTopWidth: 0,
    elevation: 0,
    paddingHorizontal: 6,
    paddingTop: 5,
  },
  tabButton: { paddingHorizontal: 1, borderRadius: 20 },
  iconPill: {
    width: 46,
    height: 29,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  activePill: {
    backgroundColor: dock.indicator,
    borderColor: dock.indicatorBorder,
    borderWidth: 1,
  },
  surface: {
    ...StyleSheet.absoluteFill,
    borderColor: dock.border,
    borderWidth: 1,
    borderRadius: 26,
    boxShadow: "0px 6px 20px rgba(0, 0, 0, 0.36)",
  },
});

export default function TabsLayout() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const bottomGap = insets.bottom + 8;
  const marginHorizontal = Math.max(12 + Math.max(insets.left, insets.right), (width - 480) / 2);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: dock.active,
        tabBarInactiveTintColor: dock.inactive,
        tabBarStyle: [
          styles.bar,
          { height: BAR_HEIGHT + bottomGap, marginHorizontal, paddingBottom: bottomGap + 5 },
        ],
        tabBarBackground: () => (
          <LinearGradient
            colors={mobileGradients.navigation}
            pointerEvents="none"
            style={[styles.surface, { bottom: bottomGap }]}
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
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600", marginTop: 2 },
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: t("tabs.home"),
          tabBarIcon: tabIcon(House),
        }}
      />
      <Tabs.Screen
        name="movies"
        options={{
          title: t("tabs.movies"),
          tabBarIcon: tabIcon(Film),
        }}
      />
      <Tabs.Screen
        name="shows"
        options={{
          title: t("tabs.shows"),
          tabBarIcon: tabIcon(Clapperboard),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: t("tabs.search"),
          tabBarIcon: tabIcon(Search),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("tabs.profile"),
          tabBarIcon: tabIcon(UserRound),
        }}
      />
    </Tabs>
  );
}
