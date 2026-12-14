import { useState, type ReactNode } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/hooks/use-theme";

type HeroSize = { width: number; height: number };

export function MediaHero({
  label,
  header,
  renderArtwork,
  children,
}: {
  label?: string;
  header: ReactNode;
  renderArtwork: (size: HeroSize) => ReactNode;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const minHeight = Math.min(740, Math.max(420, Math.round(windowHeight * 0.82)));
  const [size, setSize] = useState<HeroSize | null>(null);
  return (
    <View
      role={label ? "region" : undefined}
      aria-label={label}
      className="w-full justify-between overflow-hidden bg-background"
      style={{ minHeight }}
      onLayout={({
        nativeEvent: {
          layout: { width, height },
        },
      }) => {
        setSize((current) =>
          current?.width === width && current.height === height ? current : { width, height },
        );
      }}
    >
      {size && size.width > 0 && size.height > 0 ? renderArtwork(size) : null}
      <SafeAreaView edges={["top", "left", "right"]} pointerEvents="box-none">
        <LinearGradient
          colors={[colors.background, `${colors.background}D9`, `${colors.background}00`]}
          locations={[0, 0.47, 1]}
          className="absolute -bottom-16 left-0 right-0 top-0"
          pointerEvents="none"
        />
        {header}
      </SafeAreaView>
      <View className="mt-28" pointerEvents="box-none">
        <LinearGradient
          colors={[`${colors.background}00`, `${colors.background}F5`, colors.background]}
          locations={[0, 0.7, 1]}
          className="absolute -top-28 h-40 w-full"
          pointerEvents="none"
        />
        <View
          className="absolute bottom-0 left-0 right-0 top-12 bg-background"
          pointerEvents="none"
        />
        <SafeAreaView edges={["left", "right"]} pointerEvents="box-none">
          <View className="w-full max-w-3xl self-center px-4 pb-3" pointerEvents="box-none">
            {children}
          </View>
        </SafeAreaView>
      </View>
    </View>
  );
}
