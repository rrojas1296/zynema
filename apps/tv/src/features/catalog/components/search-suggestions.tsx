import { ChevronRight } from "lucide-react";
import { TitleTile } from "@/features/catalog/components/title-tile";
import type { Card } from "@/features/catalog/types/catalog";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Button } from "@/shared/components/button";

const MAX_SUGGESTIONS = 5;
const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export function SearchSuggestions({
  items,
  term,
  origin,
  hasMore,
  open,
  showAll,
}: {
  items: Card[];
  term: string;
  origin: string;
  hasMore: boolean;
  open: (item: Card) => void;
  showAll: () => void;
}) {
  const t = useCopy();
  const needle = fold(term);
  // Prioritize title matches within the current page; keep the server's order for ties.
  const suggestions = items
    .map((item) => {
      const title = fold(item.title).replace(/^[¿¡]+/, "");
      return { item, priority: title.startsWith(needle) ? 0 : title.includes(needle) ? 1 : 2 };
    })
    .sort((a, b) => a.priority - b.priority)
    .slice(0, MAX_SUGGESTIONS);

  return (
    <>
      <ul
        className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,clamp(7rem,9vw,10rem)),1fr))] gap-3"
        role="list"
      >
        {suggestions.map(({ item }) => (
          <li key={item.id} className="min-w-0 [&>button]:w-full">
            <TitleTile
              item={item}
              origin={origin}
              focusId={`result:${item.id}`}
              open={() => open(item)}
            />
          </li>
        ))}
      </ul>
      {(hasMore || items.length > MAX_SUGGESTIONS) && (
        <Button variant="secondary" className="mt-3" data-focus="search-show-all" onClick={showAll}>
          {t("Ver todos", "View all", "Ver todos")} <ChevronRight size={18} aria-hidden="true" />
        </Button>
      )}
    </>
  );
}
