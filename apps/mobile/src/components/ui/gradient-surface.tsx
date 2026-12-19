import type { ComponentProps } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import { mobileGradients } from "@/constants/design-tokens";
import { cn } from "@/lib/utils";

const styles = StyleSheet.create({
  wash: { position: "absolute", top: 0, left: 0, right: 0, height: 280 },
  panel: { ...StyleSheet.absoluteFill, borderRadius: 19 },
});

export function ScreenGradient() {
  return (
    <LinearGradient colors={mobileGradients.screen} style={styles.wash} pointerEvents="none" />
  );
}

export function GradientPanel({ children, className, ...props }: ComponentProps<typeof View>) {
  return (
    <View {...props} className={cn("rounded-[20px] border border-border bg-secondary", className)}>
      <LinearGradient colors={mobileGradients.panel} style={styles.panel} pointerEvents="none" />
      {children}
    </View>
  );
}
