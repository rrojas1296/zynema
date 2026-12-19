import { useBottomTabBarHeight } from "expo-router/tabs";
import { FlashList } from "@shopify/flash-list";
import { Film } from "lucide-react-native";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "@/components/ui/text";
import { GradientPanel, ScreenGradient } from "@/components/ui/gradient-surface";
import { useTheme } from "@/hooks/use-theme";
import { useHome } from "@/features/catalog/hooks/use-home";
import { useCatalogScope } from "@/features/catalog/hooks/use-catalog-scope";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import { CatalogStatus } from "@/features/catalog/components/catalog-status";
import { MediaShelf } from "@/features/catalog/components/media-shelf";
import { FeaturedCarousel } from "../components/featured-carousel";
import { HomeMasthead } from "../components/home-masthead";

export function HomeScreen() {
  const { enabled, profileId, serverId } = useCatalogScope();
  return (
    <View className="flex-1 bg-background">
      <ScreenGradient />
      <HomeFeed key={JSON.stringify([serverId, profileId])} enabled={enabled} />
    </View>
  );
}

function HomeFeed({ enabled }: { enabled: boolean }) {
  const tabBarHeight = useBottomTabBarHeight();
  const { t } = useCatalogTranslation();
  const { colors } = useTheme();
  const home = useHome();
  const data = enabled ? home.data : undefined;
  const sections = data?.sections.filter((section) => section.items.length > 0) ?? [];
  const featured = data?.featured ?? [];
  const retry = () => {
    if (enabled) void home.refetch();
  };
  return (
    <FlashList
      data={sections}
      keyExtractor={(section) => section.id}
      refreshing={home.isRefetching}
      onRefresh={retry}
      contentInsetAdjustmentBehavior="never"
      automaticallyAdjustContentInsets={false}
      ListHeaderComponent={
        <View>
          {featured.length ? (
            <FeaturedCarousel items={featured} />
          ) : (
            <SafeAreaView edges={["top", "left", "right"]}>
              <HomeMasthead />
            </SafeAreaView>
          )}
          {sections.length > 0 && home.isError ? (
            <CatalogStatus error={home.error} retry={retry} />
          ) : null}
        </View>
      }
      ListEmptyComponent={
        data && !home.isError && !featured.length ? (
          <GradientPanel className="mx-4 items-center gap-4 p-6">
            <View className="rounded-2xl bg-primary/25 p-4">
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
          </GradientPanel>
        ) : (
          <CatalogStatus
            enabled={enabled}
            loading={home.isPending}
            error={home.error}
            retry={retry}
          />
        )
      }
      renderItem={({ item }) => (
        <SafeAreaView edges={["left", "right"]} className="w-full max-w-3xl self-center">
          <MediaShelf
            title={t(`shelves.${item.titleKey.replace(/^home\./, "")}`, {
              ...item.titleParams,
              defaultValue: t("home"),
            })}
            items={item.items}
            resume={item.type === "resume"}
            presentation="home"
          />
        </SafeAreaView>
      )}
      contentContainerStyle={{ paddingBottom: tabBarHeight + 16 }}
    />
  );
}
