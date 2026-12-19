import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/text";

export function CatalogHeading({ title, description }: { title: string; description: string }) {
  return (
    <View className="gap-1">
      <Text accessibilityRole="header" className="text-3xl font-bold tracking-tight">
        {title}
      </Text>
      <Text className="text-sm text-muted-foreground">{description}</Text>
    </View>
  );
}

export function CatalogSectionHeading({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View className="flex-row items-center gap-3">
      <View aria-hidden className="h-4 w-1 rounded-full bg-emphasis/60" />
      <Text accessibilityRole="header" aria-level={2} className="shrink text-xl font-bold">
        {title}
      </Text>
      <View aria-hidden className="h-px flex-1 bg-border" />
      {action}
    </View>
  );
}
