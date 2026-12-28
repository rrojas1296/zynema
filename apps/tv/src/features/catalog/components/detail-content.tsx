import { Heart, Play, Plus, Star } from "lucide-react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Profile } from "@/features/profiles/types/profile";
import type { Details, OpenTitle } from "@/features/catalog/types/catalog";
import type { WatchTitle } from "@/features/catalog/types/watch-title";
import { Artwork } from "@/shared/components/artwork";
import { useDetailContent } from "@/features/catalog/hooks/use-detail-content";
import { DetailEpisodes } from "@/features/catalog/components/detail-episodes";
import { DetailInformation } from "@/features/catalog/components/detail-information";
import { ContentRail } from "@/features/catalog/components/content-rail";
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
        className="relative isolate grid min-h-[85vh] min-w-0 items-end px-[var(--tv-gutter)] pt-[calc(var(--tv-nav-height)+4.5rem)] pb-[clamp(2rem,6vh,4rem)]"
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
          <h1
            id="detail-title"
            className="text-[clamp(2.7rem,5.8vw,5.8rem)] leading-[1.02] font-bold tracking-[-.035em] wrap-anywhere"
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
              <li>{movie ? t("Película", "Movie", "Filme") : t("Serie", "Series", "Série")}</li>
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
                variant="play"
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
      <div className="grid min-w-0 gap-8 px-[var(--tv-gutter)] pt-5 pb-10">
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
          <div className="-mx-[var(--tv-gutter)]">
            <ContentRail
              id="related"
              title={t("También te puede gustar", "You may also like", "Você também pode gostar")}
              items={item.related}
              wide
              origin={origin}
              open={open}
            />
          </div>
        )}
      </div>
    </>
  );
}
