import { Check, Layers, Play } from "lucide-react";
import type { Details, Episode } from "@/features/catalog/types/catalog";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Artwork } from "@/shared/components/artwork";
import { Button } from "@/shared/components/button";

export function DetailEpisodes({
  item,
  season,
  selectSeason,
  play,
  origin,
}: {
  item: Details;
  season?: string;
  selectSeason: (id: string) => void;
  play: (episode: Episode) => void;
  origin: string;
}) {
  const t = useCopy();
  const episodes = item.seasons.find((entry) => entry.id === season)?.episodes ?? [];
  const progress = new Map(item.progress.map((entry) => [entry.episodeId, entry]));
  return (
    <section
      className="tv-surface-panel min-w-0 rounded-2xl border border-ui-line p-4"
      aria-labelledby="detail-episodes"
    >
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2
          id="detail-episodes"
          className="flex items-center gap-2 text-xl font-semibold tracking-tight"
        >
          <Layers size={23} aria-hidden="true" />
          {t("Episodios", "Episodes", "Episódios")}
        </h2>
        <span className="text-sm text-ui-muted tabular-nums">
          {episodes.length}{" "}
          {episodes.length === 1
            ? t("episodio", "episode", "episódio")
            : t("episodios", "episodes", "episódios")}
        </span>
      </header>
      <div
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pt-1 pb-2 [&>*]:shrink-0"
        role="group"
        aria-label={t("Temporadas", "Seasons", "Temporadas")}
      >
        {item.seasons.map((entry) => (
          <Button
            key={entry.id}
            variant="secondary"
            data-focus={`season:${entry.id}`}
            aria-pressed={season === entry.id}
            onClick={() => selectSeason(entry.id)}
          >
            {season === entry.id ? <Check size={17} aria-hidden="true" /> : null}
            {entry.number === 0
              ? t("Especiales", "Specials", "Especiais")
              : `${t("Temporada", "Season", "Temporada")} ${entry.number}`}
          </Button>
        ))}
      </div>
      {episodes.length ? (
        <ul
          className="-mx-1 mt-2 flex gap-3 overflow-x-auto px-1 pt-1 pb-2 [&>*]:shrink-0"
          role="list"
        >
          {episodes.map((episode) => {
            const state = progress.get(episode.id);
            const ratio = state?.completed
              ? 1
              : state?.duration
                ? Math.min(1, Math.max(0, state.position / state.duration))
                : 0;
            return (
              <li key={episode.id} className="w-[clamp(10rem,17vw,16rem)]">
                <button
                  type="button"
                  className="group block w-full cursor-pointer overflow-hidden rounded-brand border border-ui-line tv-surface-panel text-left hover:border-ui-focus focus:tv-surface-selected"
                  data-focus={`episode:${episode.id}`}
                  onClick={() => play(episode)}
                >
                  <div className="relative">
                    <Artwork
                      image={episode.still ?? item.backdrop}
                      origin={origin}
                      className="aspect-video"
                    />
                    <span
                      className="absolute bottom-2 left-2 grid size-8 place-items-center rounded-full bg-ui-background text-ui-ink"
                      aria-hidden="true"
                    >
                      <Play size={16} fill="currentColor" />
                    </span>
                    {ratio > 0 && (
                      <span
                        className="absolute inset-x-0 bottom-0 block h-1 bg-ui-line"
                        aria-hidden="true"
                      >
                        <span
                          className="block h-full bg-ui-accent"
                          style={{ width: `${ratio * 100}%` }}
                        />
                      </span>
                    )}
                  </div>
                  <span className="grid gap-1 p-2.5">
                    <strong className="truncate text-sm">{episode.title}</strong>
                    <small className="text-xs text-ui-muted">
                      {`${t("Episodio", "Episode", "Episódio")} ${episode.number}`}
                      {state?.completed
                        ? ` · ${t("Visto", "Watched", "Assistido")}`
                        : (state?.position ?? 0) > 0
                          ? ` · ${t("En curso", "In progress", "Em andamento")}`
                          : null}
                    </small>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="p-2 text-sm text-ui-muted">
          {t(
            "No hay episodios disponibles en esta temporada.",
            "No episodes are available in this season.",
            "Não há episódios disponíveis nesta temporada.",
          )}
        </p>
      )}
    </section>
  );
}
