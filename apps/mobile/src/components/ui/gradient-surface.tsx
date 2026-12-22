import type { ComponentProps } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import { mobileGradients } from "@/constants/design-tokens";
import { cn } from "@/lib/utils";

const styles = StyleSheet.create({
  wash: { ...StyleSheet.absoluteFill },
  panel: { position: "absolute", top: 1, bottom: 1, left: 1, right: 1 },
});

const start = { x: 0, y: 0 };
const end = { x: 1, y: 1 };
const panelStops = [0, 0.72] as const;

export function SurfaceGradient({
  selected = false,
  radius = 0,
}: {
  selected?: boolean;
  radius?: number;
}) {
  return (
    <LinearGradient
      colors={selected ? mobileGradients.selected : mobileGradients.panel}
      start={start}
      end={end}
      locations={panelStops}
      style={[styles.panel, { borderRadius: Math.max(0, radius - 1) }]}
      pointerEvents="none"
    />
  );
}

export function ScreenGradient() {
  return (
    <LinearGradient
      colors={mobileGradients.screen}
      start={start}
      end={end}
      locations={[0, 0.78]}
      style={styles.wash}
      pointerEvents="none"
    />
  );
}

export function GradientPanel({
  children,
  className,
  style,
  radius = 20,
  ...props
}: ComponentProps<typeof View> & { radius?: number }) {
  return (
    <View
      {...props}
      className={cn("border border-border bg-card", className)}
      style={[{ borderRadius: radius }, style]}
    >
      <SurfaceGradient radius={radius} />
      {children}
    </View>
  );
}
