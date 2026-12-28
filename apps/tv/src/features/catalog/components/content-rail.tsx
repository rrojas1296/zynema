import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Card, OpenTitle } from "@/features/catalog/types/catalog";
import { TitleTile } from "@/features/catalog/components/title-tile";
import { useCopy } from "@/features/settings/hooks/use-locales";

export function ContentRail({
  id,
  title,
  items,
  wide,
  origin,
  open,
}: {
  id: string;
  title: string;
  items: Card[];
  wide: boolean;
  origin: string;
  open: OpenTitle;
}) {
  const t = useCopy();
  const lane = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ previous: false, next: false });
  const updateEdges = useCallback(() => {
    const node = lane.current;
    if (!node) return;
    const previous = node.scrollLeft > 2;
    const next = node.scrollLeft + node.clientWidth < node.scrollWidth - 2;
    setEdges((current) =>
      current.previous === previous && current.next === next ? current : { previous, next },
    );
  }, []);
  useEffect(() => {
    updateEdges();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateEdges);
    if (lane.current) observer?.observe(lane.current);
    window.addEventListener("resize", updateEdges);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateEdges);
    };
  }, [items.length, updateEdges]);
  function step(direction: number) {
    const node = lane.current;
    if (node) node.scrollBy({ left: direction * node.clientWidth * 0.75, behavior: "auto" });
  }
  return (
    <section className="min-w-0" aria-label={title} data-content-rail={id}>
      <header className="flex min-h-[2rem] items-center justify-between gap-4 px-[var(--tv-gutter)]">
        <h2 className="text-[1.05rem] font-semibold tracking-[-.02em]">{title}</h2>
        {edges.previous || edges.next ? (
          <div className="flex gap-2">
            {([-1, 1] as const).map((direction) => {
              const previous = direction < 0;
              const available = previous ? edges.previous : edges.next;
              const Icon = previous ? ChevronLeft : ChevronRight;
              return (
                <button
                  key={direction}
                  type="button"
                  className="grid size-[1.9rem] cursor-pointer place-items-center rounded-full border border-ui-input bg-ui-background/65 text-ui-ink aria-disabled:cursor-default aria-disabled:opacity-40"
                  data-focus={`rail:${id}:${previous ? "previous" : "next"}`}
                  aria-label={`${previous ? t("Anterior", "Previous", "Anterior") : t("Siguiente", "Next", "Próxima")}: ${title}`}
                  aria-disabled={!available}
                  onClick={() => available && step(direction)}
                >
                  <Icon size={20} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        ) : null}
      </header>
      <div
        ref={lane}
        onScroll={updateEdges}
        className="flex gap-[.7rem] overflow-x-auto px-[var(--tv-gutter)] pt-[.65rem] pb-[.8rem] [scrollbar-width:none] [scroll-padding-inline:var(--tv-gutter)] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0"
      >
        {items.map((item) => {
          const focusId = `${id}:${item.episode?.id ?? item.id}`;
          return (
            <TitleTile
              key={focusId}
              item={item}
              origin={origin}
              focusId={focusId}
              wide={wide}
              open={() => open(item, item.episode?.id)}
            />
          );
        })}
      </div>
    </section>
  );
}
