import { View } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { CatalogImage } from "@/features/catalog/components/catalog-image";
import { ProgressBar } from "@/features/catalog/components/progress-bar";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import type { Episode, Progress } from "@/features/catalog/types/catalog.types";
import { playMedia } from "@/features/catalog/utils/media-navigation";
import { progressPercent } from "@/features/catalog/utils/playback-target";

export function EpisodeRow({
  episode,
  progress,
  mediaId,
  season,
}: {
  episode: Episode;
  progress?: Progress;
  mediaId: string;
  season: number;
}) {
  const { t } = useCatalogTranslation();
  const title = episode.title || t("episode", { number: episode.number });
  return (
    <View className="gap-3 border-b border-border py-4">
      <CatalogImage uri={episode.still} label={title} aspectRatio={16 / 9} />
      <Text className="font-semibold">
        {t("episodeNumber", { season, number: episode.number })} · {title}
      </Text>
      {episode.overview ? (
        <Text className="text-sm leading-5 text-muted-foreground">{episode.overview}</Text>
      ) : null}
      {progress ? (
        <>
          <ProgressBar percent={progress.completed ? 100 : progressPercent(progress)} />
          <Text className="text-sm text-muted-foreground">
            {progress.completed
              ? t("completed")
              : t("progress", { percent: progressPercent(progress) })}
          </Text>
        </>
      ) : null}
      <Button
        variant="secondary"
        accessibilityLabel={`${t("play")}: ${t("episodeNumber", { season, number: episode.number })} ${title}`}
        onPress={() => playMedia("episode", episode.id, mediaId, title)}
      >
        <Text>
          {t(progress && !progress.completed && progress.position > 0 ? "resume" : "play")}
        </Text>
      </Button>
    </View>
  );
}
