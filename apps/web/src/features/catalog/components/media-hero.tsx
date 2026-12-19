import { useId } from "react";
import type { ReactNode } from "react";
import { Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { HeroBackdrop } from "@/features/catalog/components/hero-backdrop";
import type { MediaCard } from "@/features/catalog/types/catalog.types";

export function MediaHero({
  media,
  genres = [],
  children,
  navigation,
  showOriginalTitle = false,
  headingLevel = "h1",
  label,
}: {
  media: Omit<MediaCard, "progress">;
  genres?: { id: string; name: string }[];
  children: ReactNode;
  navigation?: ReactNode;
  showOriginalTitle?: boolean;
  headingLevel?: "h1" | "h2";
  label?: string;
}) {
  const { t, i18n } = useTranslation();
  const titleId = useId();
  const Heading = headingLevel;
  return (
    <section
      aria-labelledby={titleId}
      className="relative isolate overflow-hidden bg-background text-white"
    >
      <HeroBackdrop backdrop={media.backdrop} poster={media.poster} />
      <div className="mx-auto flex min-h-[42rem] max-w-[100rem] flex-col justify-end px-5 pt-44 pb-10 sm:min-h-[46rem] sm:px-9 sm:pt-48 sm:pb-12 lg:min-h-[min(54rem,92svh)] lg:px-14 lg:pt-40 lg:pb-14">
        <div className="max-w-2xl space-y-5 sm:space-y-6">
          <p className="flex items-center gap-3 text-[11px] font-semibold tracking-[0.24em] uppercase text-white/80">
            <span aria-hidden="true" className="h-px w-8 bg-emphasis/60" />
            {label ?? t(media.type === "MOVIE" ? "nav.movies" : "nav.series")}
          </p>
          <Heading
            id={titleId}
            className="max-w-[15ch] text-[clamp(2.25rem,10vw,3rem)] leading-[0.98] font-black tracking-tighter text-balance break-words drop-shadow-lg sm:text-6xl lg:text-7xl xl:text-8xl"
          >
            {media.title}
          </Heading>
          {showOriginalTitle && media.originalTitle && media.title !== media.originalTitle ? (
            <p className="text-base text-white/65">{media.originalTitle}</p>
          ) : null}
          <ul className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-medium text-white/75">
            {media.rating !== null ? (
              <li className="inline-flex items-center gap-1.5 text-success">
                <Star aria-hidden="true" className="size-3.5 fill-current" />
                <span>
                  <span className="sr-only">{t("catalog.rating")}: </span>
                  {new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(
                    media.rating,
                  )}
                  <span className="ml-1.5 text-[10px] tracking-wider text-white/55">TMDB</span>
                </span>
              </li>
            ) : null}
            {media.year ? <li>{media.year}</li> : null}
            <li className="rounded-sm border border-white/25 px-1.5 py-0.5 text-[10px] tracking-wider uppercase">
              {t(media.type === "MOVIE" ? "nav.movies" : "nav.series")}
            </li>
            {genres.map((genre) => (
              <li key={genre.id} className="border-l border-white/25 pl-3">
                {genre.name}
              </li>
            ))}
          </ul>
          {media.overview ? (
            <p className="line-clamp-3 max-w-xl text-base leading-relaxed text-white/85 drop-shadow-md sm:text-lg">
              {media.overview}
            </p>
          ) : null}
          <div className="pt-1">{children}</div>
        </div>
        {navigation ? <div className="mt-10 sm:mt-12">{navigation}</div> : null}
      </div>
    </section>
  );
}
