import { Film, Heart, Play, Plus } from "lucide-react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Profile } from "@/features/profiles/types/profile";
import type { Details, OpenTitle } from "@/features/catalog/types/catalog";
import type { WatchTitle } from "@/features/catalog/types/watch-title";
import { Artwork } from "@/shared/components/artwork";
import { useDetailContent } from "@/features/catalog/hooks/use-detail-content";
import { TitleTile } from "@/features/catalog/components/title-tile";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Button } from "@/shared/components/button";

export function DetailContent({
  item,
  episodeId,
  api,
  profile,
  watch,
  open,
}: {
  item: Details;
  episodeId?: string;
  api: AuthenticatedClient;
  profile: Profile;
  watch: WatchTitle;
  open: OpenTitle;
}) {
  const t = useCopy();
  const {
    favorite,
    saving,
    error,
    season,
    setSeason,
    selected,
    resume,
    playEpisode,
    toggleFavorite,
  } = useDetailContent({ item, episodeId, api, profileId: profile.id, watch });
  return (
    <>
      <section
        className="relative isolate flex text-ui-ink min-h-[min(65vh,35rem)] items-end bg-[#211332] px-[clamp(1.25rem,4vw,3.7rem)] pt-[2.8rem] pb-[1.85rem] after:pointer-events-none after:absolute after:inset-0 after:-z-1 after:bg-[linear-gradient(90deg,#0b0b0bf5,#0b0b0b99_45%,transparent_94%),linear-gradient(0deg,#0b0b0b,transparent_58%)] min-h-[min(68vh,37rem)] pt-16"
      >
        <Artwork
          image={item.backdrop ?? item.poster}
          origin={api.server.url}
          className="absolute inset-0 -z-2 [&>img]:object-[center_34%] [&>svg]:size-20 [&>svg]:opacity-20"
          eager
        />
        <div className="grid max-w-[min(100%,38rem)] justify-items-start gap-[.63rem]">
          <span className="block text-[.61rem] font-bold tracking-[.2em] text-[#d6b1ff] uppercase">
            {item.type === "MOVIE"
              ? t("Película", "Movie", "Filme")
              : t("Serie", "Series", "Série")}
          </span>
          <h1 className="text-[clamp(2.3rem,5.25vw,5rem)] leading-[.98] font-bold tracking-[-.06em] wrap-anywhere">
            {item.title}
          </h1>
          <div className="text-[.76rem] font-semibold text-[#d6c4e7] tabular-nums">
            {[item.year, ...item.genres.slice(0, 3).map((genre) => genre.name)]
              .filter(Boolean)
              .join(" · ")}
          </div>
          {item.overview && (
            <p className="line-clamp-4 max-w-[29rem] text-[.85rem] text-[#ded9e5]">
              {item.overview}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-[.66rem]">
            {(item.type === "MOVIE" || selected) && (
              <Button
                data-focus="play"
                onClick={() =>
                  selected ? playEpisode(selected) : watch(item.title, "movie", item.id)
                }
              >
                <Play size={20} fill="currentColor" />{" "}
                {resume
                  ? t("Continuar viendo", "Continue watching", "Continuar assistindo")
                  : t("Reproducir", "Play", "Reproduzir")}
              </Button>
            )}
            <Button
              variant="secondary"
              data-focus="favorite"
              aria-pressed={favorite}
              aria-disabled={saving}
              onClick={() => void toggleFavorite()}
            >
              {favorite ? <Heart size={21} fill="currentColor" /> : <Plus size={22} />}{" "}
              {t("Mi lista", "My list", "Minha lista")}
            </Button>
          </div>
          {error && (
            <p className="text-[.77rem] text-brand-danger" role="alert">
              {error}
            </p>
          )}
        </div>
      </section>
      <div className="grid gap-[1.2rem] px-[clamp(1.25rem,4vw,3.7rem)] pt-[.68rem] pb-8">
        {item.seasons.length > 0 && (
          <section className="min-w-0">
            <h2 className="mb-1 text-[1.2rem] font-semibold tracking-tight">
              {t("Episodios", "Episodes", "Episódios")}
            </h2>
            <div className="-mx-[.4rem] flex gap-[.6rem] overflow-auto px-[.4rem] pt-[.38rem] pb-[.55rem] [scrollbar-width:thin] [&>*]:shrink-0">
              {item.seasons.map((entry) => (
                <Button
                  key={entry.id}
                  variant="secondary"
                  data-focus={`season:${entry.id}`}
                  aria-pressed={season === entry.id}
                  onClick={() => setSeason(entry.id)}
                >
                  {t("Temporada", "Season", "Temporada")} {entry.number}
                </Button>
              ))}
            </div>
            <div className="-mx-[.4rem] flex gap-[.6rem] overflow-auto px-[.4rem] pt-[.38rem] pb-[.55rem] [scrollbar-width:thin] [&>*]:shrink-0">
              {item.seasons
                .find((entry) => entry.id === season)
                ?.episodes.map((episode) => (
                  <button
                    key={episode.id}
                    className="relative block min-w-0 cursor-pointer overflow-hidden rounded-brand border border-ui-line bg-ui-panel text-left hover:border-ui-focus w-[clamp(10rem,16.5vw,16rem)]"
                    data-focus={`episode:${episode.id}`}
                    onClick={() => playEpisode(episode)}
                  >
                    <Artwork
                      image={episode.still ?? item.backdrop}
                      origin={api.server.url}
                      className="aspect-video"
                    />
                    <span className="grid gap-[.18rem] px-2 pt-[.4rem] pb-2 [&_strong]:truncate [&_strong]:text-[.82rem] [&_small]:flex [&_small]:items-center [&_small]:gap-1 [&_small]:text-[.62rem] [&_small]:text-ui-muted">
                      <strong>
                        {episode.number}. {episode.title}
                      </strong>
                      <small>
                        <Film size={14} /> {t("Episodio", "Episode", "Episódio")}
                      </small>
                    </span>
                  </button>
                ))}
            </div>
          </section>
        )}
        {item.related.length > 0 && (
          <section className="min-w-0">
            <h2 className="mb-1 text-[1.2rem] font-semibold tracking-tight">
              {t("También te puede gustar", "You may also like", "Você também pode gostar")}
            </h2>
            <div className="-mx-[.4rem] flex gap-[.6rem] overflow-auto px-[.4rem] pt-[.38rem] pb-[.55rem] [scrollbar-width:thin] [&>*]:shrink-0">
              {item.related.map((related) => (
                <TitleTile
                  key={related.id}
                  focusId={`related:${related.id}`}
                  item={related}
                  origin={api.server.url}
                  open={() => open(related)}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
