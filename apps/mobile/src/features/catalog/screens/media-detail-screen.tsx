import { useState } from "react";
import { FlashList } from "@shopify/flash-list";
import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Screen } from "@/components/shared/screen";
import { BackButton } from "@/components/shared/back-button";
import { Text } from "@/components/ui/text";
import { useMedia } from "../hooks/use-media";
import { useCatalogScope } from "../hooks/use-catalog-scope";
import { CatalogStatus } from "../components/catalog-status";
import { CatalogSectionHeading } from "../components/catalog-heading";
import { MediaActions } from "../components/media-actions";
import { MediaHero } from "../components/media-hero";
import { MediaHeroArtwork } from "../components/media-hero-artwork";
import { MediaHeroHeading } from "../components/media-hero-heading";
import { MediaMetadata } from "../components/media-metadata";
import { MediaShelf } from "../components/media-shelf";
import { ProgressBar } from "../components/progress-bar";
import { SeasonPicker } from "@/features/shows/components/season-picker";
import { EpisodeRow } from "@/features/shows/components/episode-row";
import { progressPercent, playbackTarget } from "../utils/playback-target";
import type { MediaType } from "../types/catalog.types";
import { useCatalogTranslation } from "../i18n";

export function MediaDetailScreen({ type }: { type: MediaType }) {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = typeof params.id === "string" ? params.id : (params.id?.[0] ?? "");
  const scope = useCatalogScope();
  const result = useMedia(type, id);
  const { t } = useCatalogTranslation();
  const [selection, setSelection] = useState<{ mediaId: string; seasonId: string } | null>(null);
  const detail = scope.enabled ? result.data : undefined;
  if (!detail)
    return (
      <Screen>
        <BackButton />
        <CatalogStatus
          enabled={scope.enabled}
          loading={result.isPending && Boolean(id)}
          error={result.error}
          empty={!id}
          retry={() => {
            void result.refetch();
          }}
        />
      </Screen>
    );
  const target = playbackTarget(detail);
  const defaultSeason = detail.seasons.find((season) =>
    season.episodes.some((episode) => episode.id === target?.id),
  );
  const season =
    detail.seasons.find((entry) => selection?.mediaId === id && entry.id === selection.seasonId) ??
    defaultSeason ??
    detail.seasons[0];
  const progressByEpisode = new Map(detail.progress.map((entry) => [entry.episodeId, entry]));
  const movieProgress = progressByEpisode.get(null);
  return (
    <View className="flex-1 bg-background">
      <FlashList
        data={type === "SERIES" ? (season?.episodes ?? []) : []}
        keyExtractor={(episode) => episode.id}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        refreshing={result.isRefetching}
        onRefresh={() => {
          void result.refetch();
        }}
        ListHeaderComponent={
          <View>
            <MediaHero
              header={
                <View className="w-full max-w-3xl self-center px-4 py-2" pointerEvents="box-none">
                  <BackButton className="self-start rounded-full border border-border bg-background/80" />
                </View>
              }
              renderArtwork={(size) => (
                <View className="absolute inset-0" pointerEvents="none">
                  <MediaHeroArtwork media={detail} {...size} />
                </View>
              )}
            >
              <View className="gap-3">
                <MediaHeroHeading media={detail} genres={detail.genres} />
                <MediaActions
                  key={`${scope.serverId}:${scope.profileId}:${detail.id}`}
                  detail={detail}
                  compact
                />
                {type === "MOVIE" && movieProgress ? (
                  <View className="gap-1.5">
                    <ProgressBar
                      percent={movieProgress.completed ? 100 : progressPercent(movieProgress)}
                    />
                    <Text className="text-xs text-muted-foreground">
                      {movieProgress.completed
                        ? t("completed")
                        : t("progress", { percent: progressPercent(movieProgress) })}
                    </Text>
                  </View>
                ) : null}
              </View>
            </MediaHero>
            <SafeAreaView edges={["left", "right"]} className="w-full max-w-3xl self-center">
              <View className="gap-4 px-4 pb-4">
                {result.isError ? (
                  <CatalogStatus error={result.error} retry={() => void result.refetch()} />
                ) : null}
                <MediaMetadata detail={detail} />
                {type === "SERIES" ? (
                  <View className="gap-2 pt-2">
                    <CatalogSectionHeading title={t("episodes")} />
                    <SeasonPicker
                      seasons={detail.seasons}
                      selected={season?.id}
                      onSelect={(seasonId) => setSelection({ mediaId: id, seasonId })}
                    />
                    {!season?.episodes.length ? (
                      <Text className="text-sm text-muted-foreground">{t("unavailable")}</Text>
                    ) : null}
                  </View>
                ) : null}
              </View>
            </SafeAreaView>
          </View>
        }
        renderItem={({ item }) => (
          <SafeAreaView edges={["left", "right"]} className="w-full max-w-3xl self-center">
            <View className="px-4">
              <EpisodeRow
                episode={item}
                season={season?.number ?? 0}
                mediaId={detail.id}
                progress={progressByEpisode.get(item.id)}
              />
            </View>
          </SafeAreaView>
        )}
        ListFooterComponent={
          <SafeAreaView
            edges={["left", "right", "bottom"]}
            className="w-full max-w-3xl self-center"
          >
            <MediaShelf title={t("related")} items={detail.related} />
            <Text className="p-4 text-xs text-muted-foreground">{t("attribution")}</Text>
          </SafeAreaView>
        }
        contentContainerStyle={{ paddingBottom: 16 }}
      />
    </View>
  );
}
