import { View } from "react-native";
import { Text } from "@/components/ui/text";

export function CatalogHeading({ title, description }: { title: string; description: string }) {
  return (
    <View className="gap-1">
      <Text accessibilityRole="header" className="text-3xl font-bold">
        {title}
      </Text>
      <Text className="text-muted-foreground">{description}</Text>
    </View>
  );
}
