import type { PropsWithChildren } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { cn } from "@/lib/utils";
import { ScreenGradient } from "@/components/ui/gradient-surface";

export function Screen({
  children,
  className,
  gradient = true,
}: PropsWithChildren<{ className?: string; gradient?: boolean }>) {
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className={cn("flex-1 bg-background", className)}
    >
      {gradient ? <ScreenGradient /> : null}
      {children}
    </SafeAreaView>
  );
}
