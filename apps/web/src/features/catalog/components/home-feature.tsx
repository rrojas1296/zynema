import { useId, useState } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { CatalogImage } from "@/features/catalog/components/catalog-image";
import { FeaturedMedia } from "@/features/catalog/components/featured-media";
import type { Locale, MediaCard } from "@/features/catalog/types/catalog.types";

export function HomeFeature({
  items,
  profileId,
  locale,
}: {
  items: MediaCard[];
  profileId: string;
  locale: Locale;
}) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [selectedId, setSelectedId] = useState("");
  const selectedIndex = Math.max(
    0,
    items.findIndex((item) => item.id === selectedId),
  );
  const media = items[selectedIndex];
  if (!media) return null;

  return (
    <section aria-labelledby={`${id}-heading`} className="relative isolate min-w-0 bg-background">
      <h2 id={`${id}-heading`} className="sr-only">
        {t("home.featured")}
      </h2>
      <div id={`${id}-panel`} className="relative isolate">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <CatalogImage
            key={`${media.type}-${media.id}`}
            src={media.backdrop}
            fallbackSrc={media.poster}
            eager
            className="h-full w-full"
            imageClassName="object-[65%_center] lg:object-center"
          />
          <div className="absolute inset-0 bg-linear-to-r from-background/95 via-background/75 to-background/20" />
          <div className="absolute inset-0 bg-linear-to-t from-background via-background/20 to-background/10" />
        </div>
        <div className="mx-auto flex min-h-[32rem] max-w-[100rem] items-end px-5 pt-28 pb-10 sm:min-h-[35rem] sm:px-9 sm:pt-36 sm:pb-14 lg:min-h-[37rem] lg:px-14 lg:pt-40 lg:pb-16">
          <div className="min-w-0 max-w-xl space-y-5">
            <h3 className="max-w-[16ch] text-4xl leading-[1.05] font-semibold tracking-tight text-balance break-words sm:text-5xl lg:text-6xl">
              {media.title}
            </h3>
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-foreground/85 sm:text-sm">
              <li className="font-medium text-foreground">
                {t(media.type === "MOVIE" ? "nav.movies" : "nav.series")}
              </li>
              {media.year ? <li>{media.year}</li> : null}
              {media.rating !== null ? (
                <li className="inline-flex items-center gap-1.5">
                  <Star aria-hidden="true" className="size-4 text-warning" />
                  <span className="sr-only">{t("catalog.rating")}: </span>
                  <span className="font-medium text-foreground">
                    {new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(
                      media.rating,
                    )}
                  </span>
                  <span className="ml-1 text-xs">TMDB</span>
                </li>
              ) : null}
            </ul>
            <p className="line-clamp-4 max-w-[52ch] text-sm leading-6 text-foreground/85 sm:line-clamp-3">
              {media.overview || t("catalog.noOverview")}
            </p>
            <div className="pt-1 [&_a]:min-h-9 [&_a]:max-h-10 [&_button]:min-h-9 [&_button]:max-h-10">
              <FeaturedMedia
                key={`${profileId}-${media.type}-${media.id}`}
                media={media}
                profileId={profileId}
                locale={locale}
              />
            </div>
          </div>
        </div>
      </div>
      {items.length > 1 ? (
        <div className="mx-auto flex max-w-[100rem] items-center gap-3 px-5 pb-6 sm:gap-5 sm:px-9 lg:px-14">
          <div
            role="group"
            aria-label={t("browseUi.chooseFeature", { defaultValue: "Choose a featured title" })}
            className="flex min-w-0 flex-1 gap-2 overflow-x-auto p-1 [scrollbar-width:thin]"
          >
            {items.map((item) => (
              <Button
                key={`${item.type}-${item.id}`}
                type="button"
                variant={item.id === media.id ? "outline" : "ghost"}
                aria-pressed={item.id === media.id}
                aria-controls={`${id}-panel`}
                onClick={() => setSelectedId(item.id)}
                className={
                  item.id === media.id
                    ? "h-9 max-w-56 shrink-0 border-primary/60 bg-primary/10 text-foreground"
                    : "h-9 max-w-56 shrink-0 text-muted-foreground"
                }
              >
                <span className="truncate">{item.title}</span>
              </Button>
            ))}
          </div>
          <div className="flex shrink-0 gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-9"
              aria-label={t("browseUi.previousFeature", {
                defaultValue: "Previous featured title",
              })}
              aria-controls={`${id}-panel`}
              disabled={selectedIndex === 0}
              onClick={() => setSelectedId(items[selectedIndex - 1]!.id)}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-9"
              aria-label={t("browseUi.nextFeature", { defaultValue: "Next featured title" })}
              aria-controls={`${id}-panel`}
              disabled={selectedIndex === items.length - 1}
              onClick={() => setSelectedId(items[selectedIndex + 1]!.id)}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}
      <p role="status" aria-atomic="true" className="sr-only">
        {media.title}
      </p>
    </section>
  );
}
