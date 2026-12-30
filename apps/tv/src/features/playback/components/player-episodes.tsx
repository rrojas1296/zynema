import { useState } from "react";
import { AudioLines, Play } from "lucide-react";
import type { Details } from "@/features/catalog/types/catalog";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Artwork } from "@/shared/components/artwork";
import { Button } from "@/shared/components/button";

export function PlayerEpisodes({
  seasons,
  currentId,
  origin,
  disabled,
  select,
}: {
  seasons: Details["seasons"];
  currentId: string;
  origin: string;
  disabled: boolean;
  select: (id: string) => void;
}) {
  const t = useCopy();
  const [seasonId, setSeasonId] = useState(
    () => seasons.find((season) => season.episodes.some((episode) => episode.id === currentId))?.id,
  );
  const season = seasons.find((entry) => entry.id === seasonId) ?? seasons[0];
  const seasonLabel = (number: number) =>
    number === 0
      ? t("Especiales", "Specials", "Especiais")
      : `${t("Temporada", "Season", "Temporada")} ${number}`;

  return (
    <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)] sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:grid-rows-[minmax(0,1fr)]">
      <div
        className="flex max-h-40 gap-2 overflow-auto overscroll-contain border-b border-ui-line p-3 sm:max-h-none sm:flex-col sm:border-r sm:border-b-0"
        role="group"
        aria-label={t("Temporadas", "Seasons", "Temporadas")}
      >
        {seasons.map((entry) => (
          <Button
            key={entry.id}
            variant="secondary"
            className="min-h-12! shrink-0 justify-start! rounded-lg! border-transparent! bg-transparent! bg-none! px-3! tabular-nums underline-offset-8 aria-pressed:font-bold aria-pressed:underline"
            data-focus={`player-season:${entry.id}`}
            aria-pressed={entry.id === season?.id}
            onClick={() => setSeasonId(entry.id)}
          >
            {seasonLabel(entry.number)}
          </Button>
        ))}
      </div>
      <section
        className="flex min-h-0 min-w-0 flex-col"
        aria-label={t("Episodios de la temporada", "Season episodes", "Episódios da temporada")}
      >
        {season?.episodes.length ? (
          <ul
            key={season.id}
            role="list"
            className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain p-3"
            aria-label={t("Episodios de la temporada", "Season episodes", "Episódios da temporada")}
          >
            {season.episodes.map((episode) => {
              const active = episode.id === currentId;
              return (
                <li key={episode.id} className="min-w-0">
                  <button
                    type="button"
                    data-focus={`player-episode:${episode.id}`}
                    aria-current={active ? "true" : undefined}
                    disabled={active || disabled}
                    title={episode.title}
                    className={`tv-focus-media grid w-full grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-2 text-left enabled:cursor-pointer sm:grid-cols-[6.75rem_minmax(0,1fr)_auto] ${active ? "border-ui-line tv-surface-selected" : "border-transparent bg-transparent"}`}
                    onClick={() => select(episode.id)}
                  >
                    <Artwork
                      image={episode.still}
                      origin={origin}
                      className="aspect-video rounded-lg"
                    />
                    <span className="grid min-w-0 gap-1">
                      <span className="text-xs font-medium text-ui-muted tabular-nums">
                        {t("Episodio", "Episode", "Episódio")} {episode.number}
                      </span>
                      {episode.title && (
                        <span className="line-clamp-2 text-sm font-semibold wrap-anywhere">
                          {episode.title}
                        </span>
                      )}
                      {active && (
                        <span className="flex items-center gap-1 text-xs text-ui-accent">
                          <AudioLines size={15} className="shrink-0" aria-hidden="true" />
                          {t("En reproducción", "Now playing", "Em reprodução")}
                        </span>
                      )}
                    </span>
                    {!active && <Play size={18} className="text-ui-accent" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="p-5 text-sm text-ui-muted">
            {t(
              "No hay episodios en esta temporada.",
              "No episodes in this season.",
              "Não há episódios nesta temporada.",
            )}
          </p>
        )}
      </section>
    </div>
  );
}
