import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { CatalogGrid } from "@/features/catalog/components/catalog-grid";
import { useCatalog } from "@/features/catalog/hooks/use-catalog";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import type { Genre } from "@/features/catalog/types/catalog.types";

export function HomeGenreResults({ genre }: { genre: Genre }) {
  const { t } = useCatalogTranslation();
  const result = useCatalog({ genre: genre.id, sort: "recent" });
  const items = [
    ...new Map(
      result.data?.pages.flatMap((page) => page.items).map((item) => [item.id, item]) ?? [],
    ).values(),
  ];
  return (
    <CatalogGrid
      enabled
      header={
        <View className="gap-1 px-1.5 pb-4 pt-2">
          <Text className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            {t("categories")}
          </Text>
          <Text accessibilityRole="header" className="text-3xl font-extrabold tracking-tight">
            {genre.name}
          </Text>
        </View>
      }
      items={items}
      loading={result.isPending}
      error={result.error}
      fetchingNext={result.isFetchingNextPage}
      refreshing={result.isRefetching && !result.isFetchingNextPage}
      onRefresh={() => void result.refetch()}
      retry={() => {
        if (result.isFetchNextPageError) void result.fetchNextPage();
        else void result.refetch();
      }}
      onEndReached={() => {
        if (result.hasNextPage && !result.isFetching && !result.isError)
          void result.fetchNextPage();
      }}
    />
  );
}
