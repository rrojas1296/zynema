import { useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { MediaTile } from "@/features/catalog/components/media-tile";
import type { MediaCard } from "@/features/catalog/types/catalog.types";

export function MediaShelf({
  title,
  items,
  variant = "landscape",
}: {
  title: string;
  items: MediaCard[];
  variant?: "poster" | "landscape";
}) {
  const { t } = useTranslation();
  const id = useId();
  const shelf = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const element = shelf.current;
    if (!element) return;
    const update = () =>
      setEdges({
        start: element.scrollLeft <= 1,
        end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 1,
      });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    element.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", update);
    };
  }, [items]);
  function scroll(direction: -1 | 1) {
    const element = shelf.current;
    if (element) element.scrollBy({ left: element.clientWidth * 0.8 * direction });
  }
  if (!items.length) return null;
  return (
    <section aria-labelledby={`${id}-title`} className="min-w-0">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id={`${id}-title`} className="text-xl font-semibold tracking-tight sm:text-2xl">
          {title}
        </h2>
        <div className="flex shrink-0 gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`${t("common.previous")}: ${title}`}
            aria-controls={id}
            disabled={edges.start}
            onClick={() => scroll(-1)}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`${t("common.next")}: ${title}`}
            aria-controls={id}
            disabled={edges.end}
            onClick={() => scroll(1)}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </div>
      <ul
        id={id}
        ref={shelf}
        tabIndex={0}
        aria-label={title}
        className="flex snap-x snap-proximity gap-3 overflow-x-auto rounded-xl p-1 pb-4 outline-none focus-visible:ring-2 focus-visible:ring-ring motion-safe:scroll-smooth [scrollbar-width:thin] sm:gap-4"
      >
        {items.map((item) => (
          <li
            key={item.episode ? `${item.id}:${item.episode.id}` : item.id}
            className={
              variant === "poster"
                ? "w-32 shrink-0 snap-start sm:w-40 lg:w-44 xl:w-48"
                : "w-52 shrink-0 snap-start sm:w-64"
            }
          >
            <MediaTile item={item} variant={variant} />
          </li>
        ))}
      </ul>
    </section>
  );
}
