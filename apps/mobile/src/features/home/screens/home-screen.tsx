import { FlashList } from "@shopify/flash-list";
import { ScrollView, View, useWindowDimensions } from "react-native";
import { Screen } from "@/components/shared/screen";
import { Text } from "@/components/ui/text";
import { useHome } from "@/features/catalog/hooks/use-home";
import { useCatalogScope } from "@/features/catalog/hooks/use-catalog-scope";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import { CatalogStatus } from "@/features/catalog/components/catalog-status";
import { MediaShelf } from "@/features/catalog/components/media-shelf";
import { FeaturedMedia } from "../components/featured-media";

export function HomeScreen() {
  const { t } = useCatalogTranslation();
  const scope = useCatalogScope();
  const home = useHome();
  const { width } = useWindowDimensions();
  const data = scope.enabled ? home.data : undefined;
  return (
    <Screen>
      <FlashList
        data={data?.sections ?? []}
        keyExtractor={(section) => section.id}
        refreshing={home.isRefetching}
        onRefresh={() => {
          if (scope.enabled) void home.refetch();
        }}
        ListHeaderComponent={
          <View>
            <Text accessibilityRole="header" className="px-4 pt-4 text-3xl font-bold">
              {t("home")}
            </Text>
            {data?.featured.length ? (
              <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
                {data.featured.map((media) => (
                  <View key={media.id} style={{ width }}>
                    <FeaturedMedia media={media} />
                  </View>
                ))}
              </ScrollView>
            ) : null}
            {data && home.isError ? (
              <CatalogStatus
                error={home.error}
                retry={() => {
                  void home.refetch();
                }}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <CatalogStatus
            enabled={scope.enabled}
            loading={home.isPending}
            error={home.error}
            retry={() => {
              void home.refetch();
            }}
            empty={!data?.featured.length}
          />
        }
        renderItem={({ item }) => (
          <MediaShelf
            title={t(`shelves.${item.titleKey.replace(/^home\./, "")}`, {
              ...item.titleParams,
              defaultValue: t("home"),
            })}
            items={item.items}
            resume={item.type === "resume"}
          />
        )}
        contentContainerStyle={{ paddingBottom: 32 }}
      />
    </Screen>
  );
}
