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
  return (
    <>
      <div
        className="mb-4 flex flex-wrap gap-2 border-b border-ui-line pb-4"
        role="group"
        aria-label={t("Temporadas", "Seasons", "Temporadas")}
      >
        {seasons.map((entry) => (
          <Button
            key={entry.id}
            variant="secondary"
            className="min-h-12! tabular-nums"
            data-focus={`player-season:${entry.id}`}
            aria-pressed={entry.id === season?.id}
            onClick={() => setSeasonId(entry.id)}
          >
            {entry.number === 0
              ? t("Especiales", "Specials", "Especiais")
              : `${t("Temporada", "Season", "Temporada")} ${entry.number}`}
          </Button>
        ))}
      </div>
      {season?.episodes.length ? (
        <ul
          role="list"
          className="grid gap-2"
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
                  className="grid w-full grid-cols-[minmax(0,6.75rem)_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-ui-line tv-surface-panel p-2 text-left enabled:cursor-pointer enabled:hover:border-ui-accent focus:tv-surface-selected aria-[current=true]:border-ui-accent aria-[current=true]:tv-surface-selected"
                  onClick={() => select(episode.id)}
                >
                  <Artwork
                    image={episode.still}
                    origin={origin}
                    className="aspect-video rounded-lg border border-ui-line"
                  />
                  <span className="grid min-w-0 gap-1">
                    <span className="text-xs font-semibold tracking-wide text-ui-muted uppercase tabular-nums">
                      {t("Episodio", "Episode", "Episódio")} {episode.number}
                    </span>
                    {episode.title && (
                      <span className="text-sm font-semibold wrap-anywhere">{episode.title}</span>
                    )}
                    {active ? (
                      <span className="justify-self-start rounded-full border border-ui-input tv-surface-panel px-2 py-0.5 text-xs text-ui-accent">
                        {t("En reproducción", "Now playing", "Em reprodução")}
                      </span>
                    ) : null}
                  </span>
                  {active ? (
                    <AudioLines size={18} className="text-ui-accent" aria-hidden="true" />
                  ) : (
                    <Play size={18} className="text-ui-accent" aria-hidden="true" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-ui-muted">
          {t(
            "No hay episodios en esta temporada.",
            "No episodes in this season.",
            "Não há episódios nesta temporada.",
          )}
        </p>
      )}
    </>
  );
}
