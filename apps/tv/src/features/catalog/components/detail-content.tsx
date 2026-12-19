import { Film, Heart, Play, Plus, Star, Tv } from "lucide-react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Profile } from "@/features/profiles/types/profile";
import type { Details, OpenTitle } from "@/features/catalog/types/catalog";
import type { WatchTitle } from "@/features/catalog/types/watch-title";
import { Artwork } from "@/shared/components/artwork";
import { useDetailContent } from "@/features/catalog/hooks/use-detail-content";
import { DetailEpisodes } from "@/features/catalog/components/detail-episodes";
import { DetailInformation } from "@/features/catalog/components/detail-information";
import { TitleTile } from "@/features/catalog/components/title-tile";
import { useCopy, useLocales } from "@/features/settings/hooks/use-locales";
import { Button } from "@/shared/components/button";

export function DetailContent({
  item,
  episodeId,
  focusedEpisodeId,
  api,
  profile,
  watch,
  open,
}: {
  item: Details;
  episodeId?: string;
  focusedEpisodeId?: string;
  api: AuthenticatedClient;
  profile: Profile;
  watch: WatchTitle;
  open: OpenTitle;
}) {
  const t = useCopy();
  const { locale } = useLocales();
  const {
    favorite,
    saving,
    error,
    season,
    setSeason,
    nextUp,
    resume,
    playEpisode,
    toggleFavorite,
  } = useDetailContent({ item, episodeId, focusedEpisodeId, api, profileId: profile.id, watch });
  const movie = item.type === "MOVIE";
  const Kind = movie ? Film : Tv;
  const origin = api.server.url;
  const genres = item.genres.slice(0, 3);
  const rating =
    item.rating !== null && item.rating > 0
      ? item.rating.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      : null;

  return (
    <>
      <section
        aria-labelledby="detail-title"
        className="tv-surface-wash relative isolate grid min-h-[56vh] min-w-0 items-end px-[clamp(1.25rem,4vw,3.7rem)] pt-20 pb-6"
      >
        {item.backdrop || item.poster ? (
          <>
            <Artwork
              image={item.backdrop ?? item.poster}
              origin={origin}
              className={`absolute inset-0 -z-2 [&>img]:object-[center_35%] [&>svg]:hidden ${item.backdrop ? "" : "[&>img]:opacity-40"}`}
              priority
            />
            <div
              className="tv-hero-scrim pointer-events-none absolute inset-0 -z-1"
              aria-hidden="true"
            />
          </>
        ) : null}
        <div className="grid min-w-0 max-w-[42rem] justify-items-start gap-3">
          <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-[.2em] text-ui-accent uppercase">
            <span className="h-px w-7 bg-ui-accent" aria-hidden="true" />
            <Kind size={17} className="shrink-0" aria-hidden="true" />
            {movie ? t("Película", "Movie", "Filme") : t("Serie", "Series", "Série")}
          </span>
          <h1
            id="detail-title"
            className="text-[clamp(2rem,4.5vw,4.35rem)] leading-[1.04] font-bold tracking-[-.055em] wrap-anywhere"
          >
            {item.title}
          </h1>
          {item.originalTitle && item.originalTitle !== item.title && (
            <p className="text-base text-ui-accent wrap-anywhere">{item.originalTitle}</p>
          )}
          {(item.year || rating || genres.length > 0) && (
            <ul
              className="flex flex-wrap items-center gap-2.5 text-sm font-medium text-ui-accent tabular-nums"
              role="list"
            >
              {rating ? (
                <li className="flex items-center gap-1.5 text-ui-ink">
                  <Star size={15} fill="currentColor" aria-hidden="true" /> <span>{rating}/10</span>
                </li>
              ) : null}
              {item.year ? <li>{item.year}</li> : null}
              {genres.map((genre) => (
                <li
                  key={genre.id}
                  className="max-w-full border-l border-ui-input pl-2.5 wrap-anywhere"
                >
                  {genre.name}
                </li>
              ))}
            </ul>
          )}
          {item.overview && (
            <p className="line-clamp-2 max-w-[33rem] text-sm leading-relaxed text-ui-ink wrap-anywhere">
              {item.overview}
            </p>
          )}
          {nextUp && (
            <p className="min-w-0 text-sm font-semibold text-ui-accent wrap-anywhere">
              {nextUp.season.number === 0
                ? t("Especiales", "Specials", "Especiais")
                : `${t("Temporada", "Season", "Temporada")} ${nextUp.season.number}`}
              {` · ${t("Episodio", "Episode", "Episódio")} ${nextUp.episode.number}`}
              {nextUp.episode.title ? ` — ${nextUp.episode.title}` : null}
            </p>
          )}
          <div className="flex w-full min-w-0 flex-wrap items-center gap-2">
            {(movie || nextUp) && (
              <Button
                className="min-h-12! px-5!"
                data-focus="play"
                onClick={() =>
                  nextUp ? playEpisode(nextUp.episode) : watch(item.title, "movie", item.id)
                }
              >
                <Play size={20} className="shrink-0" fill="currentColor" aria-hidden="true" />
                {resume
                  ? t("Continuar viendo", "Continue watching", "Continuar assistindo")
                  : t("Reproducir", "Play", "Reproduzir")}
              </Button>
            )}
            <Button
              className="min-h-12!"
              variant="secondary"
              data-focus="favorite"
              aria-pressed={favorite}
              aria-disabled={saving}
              onClick={() => void toggleFavorite()}
            >
              {favorite ? (
                <Heart size={20} fill="currentColor" aria-hidden="true" />
              ) : (
                <Plus size={20} aria-hidden="true" />
              )}
              {t("Mi lista", "My list", "Minha lista")}
            </Button>
          </div>
          {error && (
            <p className="text-sm text-brand-danger" role="alert">
              {error}
            </p>
          )}
        </div>
      </section>
      <div className="grid min-w-0 gap-5 px-[clamp(1.25rem,4vw,3.7rem)] pt-3 pb-8">
        {item.seasons.length > 0 && (
          <DetailEpisodes
            item={item}
            season={season}
            selectSeason={setSeason}
            play={playEpisode}
            origin={origin}
          />
        )}
        <DetailInformation item={item} origin={origin} />
        {item.related.length > 0 && (
          <section
            className="tv-surface-panel min-w-0 rounded-2xl border border-ui-line p-4"
            aria-labelledby="detail-related"
          >
            <h2 id="detail-related" className="mb-3 text-xl font-semibold tracking-tight">
              {t("También te puede gustar", "You may also like", "Você também pode gostar")}
            </h2>
            <ul
              className="-mx-1 flex gap-3 overflow-x-auto px-1 pt-1 pb-2 [&>*]:shrink-0"
              role="list"
            >
              {item.related.map((related) => (
                <li key={related.id}>
                  <TitleTile
                    item={related}
                    focusId={`related:${related.id}`}
                    origin={origin}
                    open={() => open(related)}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
