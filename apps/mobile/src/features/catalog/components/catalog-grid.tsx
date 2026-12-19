import { useBottomTabBarHeight } from "expo-router/tabs";
import { FlashList } from "@shopify/flash-list";
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ReactElement } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useTheme } from "@/hooks/use-theme";
import { useCatalogTranslation } from "../i18n";
import type { MediaCard as Card } from "../types/catalog.types";
import { MediaCard } from "./media-card";
import { CatalogStatus } from "./catalog-status";
import { CatalogPosterCard } from "./catalog-poster-card";

const POSTER_GRID_MAX_WIDTH = 896;
const LIST_PADDING = 10;
const POSTER_GAP = 12;
const MIN_POSTER_WIDTH = 144;
const styles = StyleSheet.create({
  posterGrid: { flex: 1, width: "100%", maxWidth: POSTER_GRID_MAX_WIDTH, alignSelf: "center" },
  poster: { aspectRatio: 2 / 3 },
});

function PosterGridSkeleton({ columns }: { columns: number }) {
  const { t } = useCatalogTranslation();
  return (
    <View accessible accessibilityLabel={t("loading")} accessibilityState={{ busy: true }}>
      <View aria-hidden className="flex-row">
        {Array.from({ length: columns }, (_, column) => (
          <View key={column} className="flex-1 gap-2 px-1.5 pb-4">
            <View style={styles.poster}>
              <Skeleton className="absolute inset-0 rounded-2xl" />
            </View>
            <View className="min-h-[58px] gap-1">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/3" />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function PosterGridPagination() {
  const { t } = useCatalogTranslation();
  const { colors } = useTheme();
  return (
    <View className="items-center py-4">
      <ActivityIndicator accessibilityLabel={t("loading")} color={colors.emphasis} />
    </View>
  );
}

export function CatalogGrid({
  items,
  header,
  loading,
  error,
  refreshing,
  onRefresh,
  onEndReached,
  retry,
  enabled,
  fetchingNext,
  empty = true,
  presentation = "default",
  edgeToEdgeHeader = false,
}: {
  items: Card[];
  header?: ReactElement;
  loading: boolean;
  error: unknown;
  refreshing: boolean;
  onRefresh: () => void;
  onEndReached: () => void;
  retry: () => void;
  enabled: boolean;
  fetchingNext: boolean;
  empty?: boolean;
  presentation?: "default" | "posters";
  edgeToEdgeHeader?: boolean;
}) {
  const tabBarHeight = useBottomTabBarHeight();
  const { width, fontScale } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  const posters = presentation === "posters";
  const posterWidth = Math.min(width - left - right, POSTER_GRID_MAX_WIDTH) - 2 * LIST_PADDING;
  const columnsThatFit = posters
    ? Math.floor(posterWidth / (MIN_POSTER_WIDTH + POSTER_GAP))
    : Math.floor(width / 160);
  const columns = Math.max(2, Math.min(5, columnsThatFit));
  return (
    <FlashList
      key={columns}
      style={posters ? styles.posterGrid : undefined}
      data={items}
      numColumns={columns}
      keyExtractor={(item) => item.id}
      renderItem={({ item, index }) => (
        <View
          className="flex-1"
          style={
            edgeToEdgeHeader
              ? {
                  paddingLeft: 4 + (index % columns === 0 ? left : 0),
                  paddingRight: 4 + (index % columns === columns - 1 ? right : 0),
                }
              : undefined
          }
        >
          {posters ? (
            <CatalogPosterCard media={item} fontScale={fontScale} />
          ) : (
            <MediaCard media={item} />
          )}
        </View>
      )}
      ListHeaderComponent={header}
      ListEmptyComponent={
        posters && enabled && loading && !error ? (
          <PosterGridSkeleton columns={columns} />
        ) : (
          <CatalogStatus
            enabled={enabled}
            loading={loading}
            error={error}
            retry={retry}
            empty={empty}
          />
        )
      }
      ListFooterComponent={
        !items.length ? null : posters && fetchingNext ? (
          <PosterGridPagination />
        ) : (
          <CatalogStatus error={error} retry={retry} loading={fetchingNext} />
        )
      }
      refreshing={refreshing}
      onRefresh={onRefresh}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior={edgeToEdgeHeader ? "never" : undefined}
      automaticallyAdjustContentInsets={edgeToEdgeHeader ? false : undefined}
      contentContainerStyle={{
        padding: edgeToEdgeHeader ? 0 : LIST_PADDING,
        paddingBottom: tabBarHeight + 16,
      }}
    />
  );
}
