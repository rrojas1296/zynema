import { useId, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { FeaturedMedia } from "@/features/catalog/components/featured-media";
import { MediaHero } from "@/features/catalog/components/media-hero";
import type { Locale, MediaCard } from "@/features/catalog/types/catalog.types";
import { cn } from "@/lib/utils";

export function HomeFeature({
  items,
  profileId,
  locale,
}: {
  items: MediaCard[];
  profileId: string;
  locale: Locale;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [selectedId, setSelectedId] = useState("");
  const selectedIndex = Math.max(
    0,
    items.findIndex((item) => item.id === selectedId),
  );
  const media = items[selectedIndex];
  if (!media) return null;

  return (
    <div id={id}>
      <MediaHero
        media={media}
        headingLevel="h2"
        label={t("home.featured")}
        navigation={
          items.length > 1 ? (
            <div className="flex items-center justify-between gap-5">
              <div
                role="group"
                aria-label={t("home.featured")}
                className="flex min-w-0 flex-wrap gap-1"
              >
                {items.map((item, index) => (
                  <button
                    key={`${item.type}-${item.id}`}
                    type="button"
                    aria-label={`${index + 1}: ${item.title}`}
                    aria-pressed={item.id === media.id}
                    aria-controls={id}
                    onClick={() => setSelectedId(item.id)}
                    className="group flex h-11 w-9 items-center rounded-sm px-1 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-12"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "h-0.5 w-full transition-colors group-hover:bg-white motion-reduce:transition-none",
                        item.id === media.id ? "bg-white" : "bg-white/30",
                      )}
                    />
                  </button>
                ))}
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className="hidden text-xs tabular-nums text-white/65 sm:block"
                >
                  <span className="font-semibold text-white">
                    {String(selectedIndex + 1).padStart(2, "0")}
                  </span>
                  <span className="mx-2">/</span>
                  {String(items.length).padStart(2, "0")}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-11 rounded-full border-white/30 bg-black/20 text-white hover:bg-white/15 hover:text-white"
                  aria-label={t("browseUi.previousFeature")}
                  aria-controls={id}
                  disabled={selectedIndex === 0}
                  onClick={() => setSelectedId(items[selectedIndex - 1]!.id)}
                >
                  <ChevronLeft aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-11 rounded-full border-white/30 bg-black/20 text-white hover:bg-white/15 hover:text-white"
                  aria-label={t("browseUi.nextFeature")}
                  aria-controls={id}
                  disabled={selectedIndex === items.length - 1}
                  onClick={() => setSelectedId(items[selectedIndex + 1]!.id)}
                >
                  <ChevronRight aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null
        }
      >
        <FeaturedMedia
          key={`${media.type}-${media.id}`}
          media={media}
          profileId={profileId}
          locale={locale}
        />
      </MediaHero>
      <p role="status" aria-atomic="true" className="sr-only">
        {media.title}
      </p>
    </div>
  );
}
