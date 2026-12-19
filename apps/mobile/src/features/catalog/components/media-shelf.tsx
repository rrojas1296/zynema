import { FlashList } from "@shopify/flash-list";
import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import type { MediaCard as Card } from "../types/catalog.types";
import { MediaCard } from "./media-card";
import { ResumeMediaCard } from "./resume-media-card";

export function MediaShelf({
  title,
  items,
  resume = false,
  presentation = "default",
}: {
  title: string;
  items: Card[];
  resume?: boolean;
  presentation?: "default" | "home";
}) {
  if (!items.length) return null;
  const home = presentation === "home";
  return (
    <View className={cn("gap-3", home ? "py-3.5" : "py-3")}>
      <View className="flex-row items-center gap-2.5 px-4">
        {home ? <View aria-hidden className="h-4 w-1 rounded-full bg-emphasis/60" /> : null}
        <Text accessibilityRole="header" className="flex-1 text-xl font-bold tracking-tight">
          {title}
        </Text>
      </View>
      <FlashList
        horizontal
        data={items}
        keyExtractor={(item) => `${item.id}:${item.episode?.id ?? ""}`}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) =>
          resume ? (
            <View className="px-1.5" style={{ width: 198 }}>
              <ResumeMediaCard media={item} />
            </View>
          ) : (
            <View style={{ width: home ? 132 : 144 }}>
              <MediaCard media={item} compact={home} />
            </View>
          )
        }
        contentContainerStyle={{ paddingHorizontal: 10 }}
      />
    </View>
  );
}
