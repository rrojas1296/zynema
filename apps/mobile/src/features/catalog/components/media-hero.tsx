import { useState, type ReactNode } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/hooks/use-theme";

type HeroSize = { width: number; height: number };

const ARTWORK_BOTTOM_GUTTER = 12;

export function MediaHero({
  label,
  compact = false,
  header,
  renderArtwork,
  children,
}: {
  label?: string;
  compact?: boolean;
  header: ReactNode;
  renderArtwork: (size: HeroSize) => ReactNode;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const minHeight = compact
    ? Math.min(490, Math.max(320, Math.round(windowHeight * 0.57)))
    : Math.min(740, Math.max(420, Math.round(windowHeight * 0.82)));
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
      {size && size.width > 0 && size.height > ARTWORK_BOTTOM_GUTTER ? (
        // Stop the artwork before the hero edge so native layer rounding cannot expose it below the fade.
        <View
          className="absolute left-0 right-0 top-0 overflow-hidden"
          style={{ bottom: ARTWORK_BOTTOM_GUTTER }}
          pointerEvents="box-none"
        >
          {renderArtwork({ width: size.width, height: size.height - ARTWORK_BOTTOM_GUTTER })}
        </View>
      ) : null}
      <SafeAreaView edges={["top", "left", "right"]} pointerEvents="box-none">
        <LinearGradient
          colors={[colors.background, `${colors.background}D9`, `${colors.background}00`]}
          locations={[0, 0.47, 1]}
          className="absolute -bottom-16 left-0 right-0 top-0"
          pointerEvents="none"
        />
        {header}
      </SafeAreaView>
      <View className={compact ? "mt-12" : "mt-28"} pointerEvents="box-none">
        <LinearGradient
          colors={[
            `${colors.background}00`,
            `${colors.background}F5`,
            colors.background,
            colors.background,
          ]}
          locations={[0, 0.46, 0.66, 1]}
          className="absolute -top-28 -bottom-1 left-0 right-0"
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
