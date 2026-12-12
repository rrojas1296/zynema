import { FlashList } from "@shopify/flash-list";
import { Film } from "lucide-react-native";
import { View } from "react-native";
import { Screen } from "@/components/shared/screen";
import { Text } from "@/components/ui/text";
import { useTheme } from "@/hooks/use-theme";
import { useHome } from "@/features/catalog/hooks/use-home";
import { useCatalogScope } from "@/features/catalog/hooks/use-catalog-scope";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import { CatalogHeading } from "@/features/catalog/components/catalog-heading";
import { CatalogStatus } from "@/features/catalog/components/catalog-status";
import { MediaShelf } from "@/features/catalog/components/media-shelf";
import { FeaturedCarousel } from "../components/featured-carousel";

export function HomeScreen() {
  const { t } = useCatalogTranslation();
  const { colors } = useTheme();
  const scope = useCatalogScope();
  const home = useHome();
  const data = scope.enabled ? home.data : undefined;
  const sections = data?.sections.filter((section) => section.items.length > 0) ?? [];
  const featured = data?.featured ?? [];
  const retry = () => {
    if (scope.enabled) void home.refetch();
  };
  return (
    <Screen>
      <View className="w-full max-w-3xl flex-1 self-center">
        <FlashList
          data={sections}
          keyExtractor={(section) => section.id}
          refreshing={home.isRefetching}
          onRefresh={retry}
          ListHeaderComponent={
            <View>
              <View className="px-4 pb-4 pt-3">
                <CatalogHeading title={t("home")} description={t("homePrompt")} />
              </View>
              {featured.length ? (
                <View className="px-4 pb-4">
                  <FeaturedCarousel items={featured} />
                </View>
              ) : null}
              {sections.length > 0 && home.isError ? (
                <CatalogStatus error={home.error} retry={retry} />
              ) : null}
            </View>
          }
          ListEmptyComponent={
            data && !home.isError && !featured.length ? (
              <View className="mx-4 items-center gap-4 rounded-2xl border border-border bg-card p-6">
                <View className="rounded-2xl bg-secondary p-4">
                  <Film size={26} color={colors.foreground} aria-hidden />
                </View>
                <View className="gap-2">
                  <Text accessibilityRole="header" className="text-center text-xl font-bold">
                    {t("homeEmpty")}
                  </Text>
                  <Text className="text-center leading-6 text-muted-foreground">
                    {t("homeEmptyHint")}
                  </Text>
                </View>
              </View>
            ) : (
              <CatalogStatus
                enabled={scope.enabled}
                loading={home.isPending}
                error={home.error}
                retry={retry}
              />
            )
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
      </View>
    </Screen>
  );
}
