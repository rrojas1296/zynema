import { useState } from "react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Profile } from "@/features/profiles/types/profile";
import type { OpenTitle } from "@/features/catalog/types/catalog";
import type { WatchTitle } from "@/features/catalog/types/watch-title";
import { Artwork } from "@/shared/components/artwork";
import { Notice } from "@/shared/components/notice";
import { RequestStatus } from "@/shared/components/request-status";
import { useHome } from "@/features/catalog/hooks/use-home";
import { sectionLabels } from "@/features/catalog/constants/catalog-copy";
import { ContentRail } from "@/features/catalog/components/content-rail";
import { HomeFeatureActions } from "@/features/catalog/components/home-feature-actions";
import { useCopy, useLocales } from "@/features/settings/hooks/use-locales";

export function HomeScreen({
  api,
  profile,
  open,
  watch,
}: {
  api: AuthenticatedClient;
  profile: Profile;
  open: OpenTitle;
  watch: WatchTitle;
}) {
  const t = useCopy();
  const { locale, metadataLocale } = useLocales();
  const { value, error, retry } = useHome(api, profile.id);
  const [highlight, setHighlight] = useState(0);
  const featured = value?.featured[highlight] ?? value?.featured[0];
  if (!value)
    return (
      <div className="pt-[var(--tv-nav-height)]">
        <RequestStatus error={error} retry={retry} />
      </div>
    );
  const sections = value.sections.filter((section) => section.items.length);
  const rating =
    featured?.rating && featured.rating > 0
      ? featured.rating.toLocaleString(locale, {
          maximumFractionDigits: 1,
          minimumFractionDigits: 1,
        })
      : null;
  return (
    <>
      <section
        data-home-hero
        className={`relative isolate flex min-w-0 items-end px-[var(--tv-gutter)] pt-[calc(var(--tv-nav-height)+3rem)] pb-[clamp(2rem,7vh,4rem)] text-ui-ink ${featured ? "min-h-[88vh]" : "min-h-[65vh]"}`}
        aria-labelledby="home-featured-title"
      >
        <Artwork
          image={featured?.backdrop ?? featured?.poster}
          origin={api.server.url}
          className="absolute inset-0 -z-2 [&>img]:object-[center_30%] [&>svg]:size-20 [&>svg]:opacity-15"
          priority
        />
        <div
          className="tv-hero-scrim pointer-events-none absolute inset-0 -z-1"
          aria-hidden="true"
        />
        <div className="grid w-full max-w-[min(100%,34rem)] justify-items-start gap-[1rem]">
          <h1
            id="home-featured-title"
            className="line-clamp-3 text-[clamp(2.7rem,5.8vw,5.8rem)] leading-[1.02] font-bold tracking-[-.035em] wrap-anywhere text-balance"
          >
            {featured?.title ?? `${t("Hola", "Hello", "Olá")}, ${profile.name}`}
          </h1>
          {featured ? (
            <div className="flex flex-wrap items-center gap-3 text-[.8rem] font-medium text-ui-accent tabular-nums">
              {featured.year ? <span>{featured.year}</span> : null}
              <span className={featured.year ? "border-l border-ui-input pl-3" : ""}>
                {featured.type === "MOVIE"
                  ? t("Película", "Movie", "Filme")
                  : t("Serie", "Series", "Série")}
              </span>
              {rating ? <span className="border-l border-ui-input pl-3">{rating}/10</span> : null}
            </div>
          ) : null}
          <p className="line-clamp-3 max-w-[29rem] text-[.86rem] leading-relaxed text-ui-ink">
            {featured?.overview ||
              t(
                "Descubre películas y series de tu biblioteca personal.",
                "Discover movies and series from your library.",
                "Explore filmes e séries da sua biblioteca.",
              )}
          </p>
          {featured ? (
            <HomeFeatureActions
              key={`${profile.id}:${featured.type}:${featured.id}:${metadataLocale}`}
              api={api}
              profileId={profile.id}
              item={featured}
              watch={watch}
              details={() => open(featured)}
            />
          ) : null}
          {value.featured.length > 1 ? (
            <div className="mt-1 flex gap-1" aria-label={t("Destacados", "Featured", "Destaques")}>
              {value.featured.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  className="group grid min-h-[1.6rem] min-w-[1.6rem] cursor-pointer place-items-center rounded-full bg-transparent p-1"
                  data-focus={`featured:${index}`}
                  aria-label={`${t("Mostrar", "Show", "Mostrar")} ${item.title}`}
                  aria-pressed={featured?.id === item.id}
                  onClick={() => setHighlight(index)}
                >
                  <span className="h-[.2rem] w-[.8rem] rounded-full bg-ui-muted group-aria-pressed:w-[1.3rem] group-aria-pressed:bg-ui-ink" />
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </section>
      <div className="relative grid gap-[1.35rem] pb-10">
        {sections.map((section) => (
          <ContentRail
            key={section.id}
            id={section.id}
            title={
              section.titleParams?.name ??
              t(...(sectionLabels[section.type] ?? ["Explorar", "Explore", "Explorar"]))
            }
            items={section.items}
            wide={section.type === "resume" || section.type === "newEpisodes"}
            origin={api.server.url}
            open={open}
          />
        ))}
        {!featured && !sections.length ? (
          <div className="px-[var(--tv-gutter)]">
            <Notice
              title={t(
                "Tu biblioteca está vacía",
                "Your library is empty",
                "Sua biblioteca está vazia",
              )}
            >
              {t(
                "Añade contenido desde Zynema Web para verlo aquí.",
                "Add content from Zynema Web to see it here.",
                "Adicione conteúdo pelo Zynema Web para vê-lo aqui.",
              )}
            </Notice>
          </div>
        ) : null}
      </div>
    </>
  );
}
