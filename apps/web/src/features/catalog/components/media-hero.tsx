import type { ReactNode } from "react";
import { Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CatalogImage } from "@/features/catalog/components/catalog-image";
import type { MediaCard } from "@/features/catalog/types/catalog.types";

export function MediaHero({
  media,
  genres = [],
  children,
  navigation,
  showOriginalTitle = false,
}: {
  media: Omit<MediaCard, "progress">;
  genres?: { id: string; name: string }[];
  children: ReactNode;
  navigation?: ReactNode;
  showOriginalTitle?: boolean;
}) {
  const { t, i18n } = useTranslation();
  return (
    <section
      aria-labelledby="media-hero-title"
      className="relative isolate overflow-hidden bg-background"
    >
      <CatalogImage
        key={media.id}
        src={media.backdrop}
        fallbackSrc={media.poster}
        eager
        className="absolute inset-0 -z-20 size-full"
        imageClassName="object-[65%_top] sm:object-[center_30%]"
      />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-t from-background via-background/65 to-background/15" />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-r from-background/95 via-background/65 to-transparent" />
      <div className="mx-auto flex min-h-[36rem] max-w-[100rem] flex-col justify-end px-5 pt-40 pb-9 sm:min-h-[40rem] sm:px-9 sm:pt-44 sm:pb-12 lg:min-h-[72dvh] lg:px-14">
        <div className="max-w-2xl space-y-5">
          <h1
            id="media-hero-title"
            className="text-4xl leading-[1.08] font-semibold tracking-tight text-balance break-words sm:text-5xl lg:text-6xl"
          >
            {media.title}
          </h1>
          {showOriginalTitle && media.originalTitle && media.title !== media.originalTitle ? (
            <p className="text-base text-foreground/70">{media.originalTitle}</p>
          ) : null}
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium text-foreground/85">
            <li>{t(media.type === "MOVIE" ? "nav.movies" : "nav.series")}</li>
            {media.year ? <li>{media.year}</li> : null}
            {media.rating !== null ? (
              <li className="inline-flex items-center gap-1.5">
                <Star aria-hidden="true" className="size-3.5 text-foreground/70" />
                <span>
                  <span className="sr-only">{t("catalog.rating")}: </span>
                  {new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(
                    media.rating,
                  )}
                  <span className="ml-1.5 text-xs text-foreground/65">TMDB</span>
                </span>
              </li>
            ) : null}
            {genres.map((genre) => (
              <li key={genre.id}>{genre.name}</li>
            ))}
          </ul>
          {media.overview ? (
            <p className="line-clamp-3 max-w-xl text-sm leading-7 text-foreground/85 sm:text-base">
              {media.overview}
            </p>
          ) : null}
          {children}
        </div>
        {navigation ? <div className="mt-7">{navigation}</div> : null}
      </div>
    </section>
  );
}
