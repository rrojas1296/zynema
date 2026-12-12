import { FlashList } from "@shopify/flash-list";
import { View } from "react-native";
import { Text } from "@/components/ui/text";
import type { MediaCard as Card } from "../types/catalog.types";
import { MediaCard } from "./media-card";

export function MediaShelf({
  title,
  items,
  resume = false,
}: {
  title: string;
  items: Card[];
  resume?: boolean;
}) {
  if (!items.length) return null;
  return (
    <View className="gap-3 py-3">
      <Text accessibilityRole="header" className="px-4 text-xl font-bold">
        {title}
      </Text>
      <FlashList
        horizontal
        data={items}
        keyExtractor={(item) => `${item.id}:${item.episode?.id ?? ""}`}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => (
          <View style={{ width: 144 }}>
            <MediaCard media={item} resume={resume} />
          </View>
        )}
        contentContainerStyle={{ paddingHorizontal: 10 }}
      />
    </View>
  );
}
