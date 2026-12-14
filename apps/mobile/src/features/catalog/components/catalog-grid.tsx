import { useBottomTabBarHeight } from "expo-router/tabs";
import { FlashList } from "@shopify/flash-list";
import { useWindowDimensions, View } from "react-native";
import type { ReactElement } from "react";
import type { MediaCard as Card } from "../types/catalog.types";
import { MediaCard } from "./media-card";
import { CatalogStatus } from "./catalog-status";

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
}) {
  const tabBarHeight = useBottomTabBarHeight();
  const { width } = useWindowDimensions();
  const columns = Math.max(2, Math.min(5, Math.floor(width / 160)));
  return (
    <FlashList
      key={columns}
      data={items}
      numColumns={columns}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <View className="flex-1">
          <MediaCard media={item} />
        </View>
      )}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <CatalogStatus
          enabled={enabled}
          loading={loading}
          error={error}
          retry={retry}
          empty={empty}
        />
      }
      ListFooterComponent={
        items.length ? <CatalogStatus error={error} retry={retry} loading={fetchingNext} /> : null
      }
      refreshing={refreshing}
      onRefresh={onRefresh}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 10, paddingBottom: tabBarHeight + 16 }}
    />
  );
}
