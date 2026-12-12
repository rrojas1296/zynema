import { useState } from "react";
import { FlashList } from "@shopify/flash-list";
import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Screen } from "@/components/shared/screen";
import { BackButton } from "@/components/shared/back-button";
import { DetailHeading } from "@/features/catalog/components/detail-heading";
import { Text } from "@/components/ui/text";
import { useMedia } from "../hooks/use-media";
import { useCatalogScope } from "../hooks/use-catalog-scope";
import { CatalogStatus } from "../components/catalog-status";
import { CatalogImage } from "../components/catalog-image";
import { MediaActions } from "../components/media-actions";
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
  const movieProgress = detail.progress.find((entry) => entry.episodeId === null);
  return (
    <Screen>
      <FlashList
        data={type === "SERIES" ? (season?.episodes ?? []) : []}
        keyExtractor={(episode) => episode.id}
        refreshing={result.isRefetching}
        onRefresh={() => {
          void result.refetch();
        }}
        ListHeaderComponent={
          <View className="gap-4 p-4">
            <BackButton />
            <CatalogImage
              uri={detail.backdrop ?? detail.poster}
              label={detail.title}
              aspectRatio={16 / 9}
            />
            <DetailHeading detail={detail} />
            <MediaActions
              key={`${scope.serverId}:${scope.profileId}:${detail.id}`}
              detail={detail}
            />
            {type === "MOVIE" && movieProgress ? (
              <>
                <ProgressBar
                  percent={movieProgress.completed ? 100 : progressPercent(movieProgress)}
                />
                <Text className="text-muted-foreground">
                  {movieProgress.completed
                    ? t("completed")
                    : t("progress", { percent: progressPercent(movieProgress) })}
                </Text>
              </>
            ) : null}
            {result.isError ? (
              <CatalogStatus
                error={result.error}
                retry={() => {
                  void result.refetch();
                }}
              />
            ) : null}
            <MediaMetadata detail={detail} />
            {type === "SERIES" ? (
              <SeasonPicker
                seasons={detail.seasons}
                selected={season?.id}
                onSelect={(seasonId) => setSelection({ mediaId: id, seasonId })}
              />
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <View className="px-4">
            <EpisodeRow
              episode={item}
              season={season?.number ?? 0}
              mediaId={detail.id}
              progress={detail.progress.find((entry) => entry.episodeId === item.id)}
            />
          </View>
        )}
        ListFooterComponent={
          <View>
            <MediaShelf title={t("related")} items={detail.related} />
            <Text className="p-4 text-xs text-muted-foreground">{t("attribution")}</Text>
          </View>
        }
        contentContainerStyle={{ paddingBottom: 32 }}
      />
    </Screen>
  );
}
