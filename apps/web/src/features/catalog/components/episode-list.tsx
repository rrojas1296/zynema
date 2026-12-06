import { Play } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/shared/select-field";
import { SelectItem } from "@/components/ui/select";
import { CatalogImage } from "@/features/catalog/components/catalog-image";
import { WatchStatusButton } from "@/features/catalog/components/watch-status-button";
import type { Progress as PlaybackProgress, Season } from "@/features/catalog/types/catalog.types";
import { watchPath } from "@/features/catalog/utils/media-links";

export function EpisodeList({
  seriesId,
  seasons,
  progress,
}: {
  seriesId: string;
  seasons: Season[];
  progress: PlaybackProgress[];
}) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState("");
  const season = seasons.find(({ id }) => id === selected) ?? seasons[0];
  const watchedByEpisode = new Map(progress.map((entry) => [entry.episodeId, entry]));
  return (
    <section aria-labelledby="series-episodes" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="series-episodes" className="text-xl font-semibold tracking-tight sm:text-2xl">
          {t("catalog.episodes")}
        </h2>
        {season ? (
          <SelectField
            value={season.id}
            className="w-auto max-w-full"
            aria-label={t("catalog.season", { number: season.number })}
            onValueChange={setSelected}
          >
            {seasons.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {t("catalog.season", { number: item.number })}
              </SelectItem>
            ))}
          </SelectField>
        ) : null}
      </div>
      {!season || !season.episodes.length ? (
        <p className="py-6 text-sm text-muted-foreground">{t("catalog.unavailable")}</p>
      ) : (
        <ul className="divide-y divide-border/60">
          {season.episodes.map((episode) => {
            const watched = watchedByEpisode.get(episode.id);
            const label = `${t("catalog.episode", { number: episode.number })}${episode.title ? ` — ${episode.title}` : ""}`;
            const resuming = watched && !watched.completed && watched.position > 0;
            const playLabel = `${t(resuming ? "catalog.resume" : "player.play")}: ${label}`;
            return (
              <li
                key={episode.id}
                className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-start gap-x-4 gap-y-3 py-5 first:pt-0 sm:grid-cols-[11rem_minmax(0,1fr)_auto] sm:items-center sm:gap-5 lg:grid-cols-[14rem_minmax(0,1fr)_auto]"
              >
                <Link
                  to={watchPath("episode", episode.id, seriesId)}
                  aria-label={playLabel}
                  className="group relative block overflow-hidden rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
                >
                  <CatalogImage src={episode.still} className="aspect-video" />
                  <div className="absolute inset-0 grid place-items-center bg-background/25 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 motion-safe:transition-opacity">
                    <Play aria-hidden="true" className="size-6 fill-current" />
                  </div>
                  {resuming && watched.duration > 0 ? (
                    <Progress
                      aria-label={t("catalog.resume")}
                      max={watched.duration}
                      value={watched.position}
                      className="absolute inset-x-0 bottom-0 h-1 rounded-none"
                    />
                  ) : null}
                </Link>
                <div className="min-w-0 space-y-2">
                  <h3 className="text-sm leading-6 font-medium sm:text-base">{label}</h3>
                  {episode.overview ? (
                    <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                      {episode.overview}
                    </p>
                  ) : null}
                  <p
                    className={
                      watched?.completed ? "text-xs text-success" : "text-xs text-muted-foreground"
                    }
                  >
                    {t(watched?.completed ? "catalog.watched" : "status.READY")}
                  </p>
                </div>
                <div className="col-start-2 flex items-center gap-2 sm:col-start-auto">
                  <Button asChild variant="outline" size="icon" title={playLabel}>
                    <Link aria-label={playLabel} to={watchPath("episode", episode.id, seriesId)}>
                      <Play aria-hidden="true" />
                    </Link>
                  </Button>
                  <WatchStatusButton
                    kind="episode"
                    id={episode.id}
                    completed={Boolean(watched?.completed)}
                    labelContext={label}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
