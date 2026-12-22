import { Link } from "expo-router";
import { Check, Play } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { GradientPanel, SurfaceGradient } from "@/components/ui/gradient-surface";
import { useTheme } from "@/hooks/use-theme";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import type { Episode, Progress } from "@/features/catalog/types/catalog.types";
import { playbackHref } from "@/features/catalog/utils/media-navigation";
import { progressPercent } from "@/features/catalog/utils/playback-target";
import { EpisodeThumbnail } from "./episode-thumbnail";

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
  const { colors } = useTheme();
  const title = episode.title || t("episode", { number: episode.number });
  const number = t("episodeNumber", { season, number: episode.number });
  const percent = progress ? progressPercent(progress) : 0;
  const inProgress = Boolean(progress && !progress.completed && progress.position > 0);
  const status = progress?.completed
    ? t("completed")
    : inProgress
      ? t("progress", { percent })
      : null;
  return (
    <GradientPanel radius={16} className="mb-3 gap-3 p-3">
      <Link href={playbackHref("episode", episode.id, mediaId, title)} asChild>
        <Pressable
          className="min-h-12 flex-row items-center gap-3 rounded-xl active:opacity-75"
          accessibilityLabel={[t(inProgress ? "resume" : "play"), number, title, status]
            .filter(Boolean)
            .join(" · ")}
        >
          <EpisodeThumbnail
            uri={episode.still}
            title={title}
            percent={inProgress ? percent : undefined}
            className="w-[36%] max-w-[160px]"
          />
          <View className="min-w-0 flex-1 gap-1">
            <Text className="text-xs font-semibold tabular-nums text-muted-foreground">
              {number}
            </Text>
            <Text className="text-base font-semibold leading-5">{title}</Text>
            {status ? (
              <View className="flex-row items-center gap-1">
                {progress?.completed ? <Check size={13} color={colors.muted} aria-hidden /> : null}
                <Text className="shrink text-xs text-muted-foreground">{status}</Text>
              </View>
            ) : null}
          </View>
          <View aria-hidden className="size-9 items-center justify-center rounded-full bg-primary">
            <SurfaceGradient selected radius={9999} />
            <Play size={16} color="#fafafa" fill="#fafafa" />
          </View>
        </Pressable>
      </Link>
      {episode.overview ? (
        <Text className="text-sm leading-5 text-muted-foreground">{episode.overview}</Text>
      ) : null}
    </GradientPanel>
  );
}
