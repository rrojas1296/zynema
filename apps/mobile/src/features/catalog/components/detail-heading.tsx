import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { CatalogImage } from "@/features/catalog/components/catalog-image";
import type { Details } from "@/features/catalog/types/catalog.types";

export function DetailHeading({ detail }: { detail: Details }) {
  return (
    <View className="flex-row items-start gap-4">
      {detail.poster ? (
        <View className="w-24">
          <CatalogImage uri={detail.poster} label={detail.title} />
        </View>
      ) : null}
      <View className="flex-1 gap-3">
        <Text accessibilityRole="header" className="text-3xl font-bold">
          {detail.title}
        </Text>
        <Text className="leading-6 text-muted-foreground">
          {[detail.year, detail.rating?.toFixed(1), ...detail.genres.map((genre) => genre.name)]
            .filter((value) => value != null)
            .join(" · ")}
        </Text>
      </View>
    </View>
  );
}
