import { useEffect, useId, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useReducedMotion } from "motion/react";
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
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const reducedMotion = useReducedMotion();
  const rotating = !paused && !hovered && !hidden && !reducedMotion && items.length > 1;
  const selectedIndex = Math.max(
    0,
    items.findIndex((item) => item.id === selectedId),
  );
  const media = items[selectedIndex];

  useEffect(() => {
    const updateVisibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => document.removeEventListener("visibilitychange", updateVisibility);
  }, []);

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setTimeout(() => {
      setSelectedId(items[(selectedIndex + 1) % items.length]!.id);
    }, 7_000);
    return () => window.clearTimeout(timer);
  }, [items, selectedIndex, rotating]);

  if (!media) return null;

  return (
    <div
      id={id}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={(event) => {
        if (
          !event.currentTarget.contains(event.relatedTarget) &&
          !(event.target instanceof Element && event.target.closest("[data-feature-rotation]"))
        ) {
          setPaused(true);
        }
      }}
    >
      <MediaHero
        media={media}
        headingLevel="h2"
        label={t("home.featured")}
        navigation={
          items.length > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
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
                    onClick={() => {
                      setPaused(true);
                      setSelectedId(item.id);
                    }}
                    className="group flex h-11 w-6 items-center rounded-sm px-1 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-12"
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
              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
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
                {!reducedMotion ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-11 rounded-full border-white/30 bg-black/20 text-white hover:bg-white/15 hover:text-white"
                    data-feature-rotation
                    aria-label={t(paused ? "browseUi.resumeFeatures" : "browseUi.pauseFeatures")}
                    aria-controls={id}
                    onClick={() => setPaused((previous) => !previous)}
                  >
                    {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-11 rounded-full border-white/30 bg-black/20 text-white hover:bg-white/15 hover:text-white"
                  aria-label={t("browseUi.previousFeature")}
                  aria-controls={id}
                  disabled={selectedIndex === 0}
                  onClick={() => {
                    setPaused(true);
                    setSelectedId(items[selectedIndex - 1]!.id);
                  }}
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
                  onClick={() => {
                    setPaused(true);
                    setSelectedId(items[selectedIndex + 1]!.id);
                  }}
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
      <p
        role="status"
        aria-live={rotating ? "off" : "polite"}
        aria-atomic="true"
        className="sr-only"
      >
        {media.title}
      </p>
    </div>
  );
}
