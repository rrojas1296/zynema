import type { PropsWithChildren } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { cn } from "@/lib/utils";

export function Screen({ children, className }: PropsWithChildren<{ className?: string }>) {
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className={cn("flex-1 bg-background", className)}
    >
      {children}
    </SafeAreaView>
  );
}
