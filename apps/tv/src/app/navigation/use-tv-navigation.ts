import { useCallback, useRef, useState } from "react";
import type { Card, CatalogTab } from "@/features/catalog/types/catalog";
import type { WatchTitle } from "@/features/catalog/types/watch-title";
import type { Entry, Route } from "./routes";

const home: Entry = { route: { name: "home" } };

export function useTvNavigation() {
  const [stack, setStack] = useState<Entry[]>([home]);
  const view = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLElement>(null);
  const entry = stack[stack.length - 1]!;
  const { route } = entry;

  function remember(routeToKeep = route): Entry {
    return {
      route: routeToKeep,
      focus: document.activeElement?.getAttribute("data-focus") ?? undefined,
      scroll: content.current?.scrollTop,
    };
  }
  function push(next: Route, previous = route) {
    const origin = remember(previous);
    setStack((current) => [...current.slice(0, -1), origin, { route: next }]);
  }
  function replace(next: Route) {
    setStack((current) => [...current.slice(0, -1), { route: next }]);
  }
  function rememberCurrent() {
    const origin = remember();
    setStack((current) => [...current.slice(0, -1), origin]);
  }
  const reset = useCallback(() => setStack([home]), []);
  const goBack = useCallback(() => {
    setStack((current) => (current.length > 1 ? current.slice(0, -1) : [home]));
  }, []);
  function selectSection(name: "home" | CatalogTab) {
    if (route.name !== name)
      setStack([{ route: name === "home" ? { name } : { name, page: 1, term: "" } }]);
  }
  function openTitle(item: Card, episodeId?: string) {
    push({ name: "detail", item, episodeId });
  }
  function openSearchResult(item: Card, term: string, page: number, allResults: boolean) {
    push({ name: "detail", item }, { name: "search", term, page, allResults });
  }
  const watch: WatchTitle = (title, kind, id, seasons) => {
    push({ name: "player", title, kind, id, seasons });
  };
  function selectEpisode(id: string) {
    if (route.name === "player" && route.kind === "episode" && route.id !== id) {
      replace({ ...route, id });
    }
  }

  return {
    view,
    content,
    entry,
    route,
    reset,
    goBack,
    push,
    replace,
    rememberCurrent,
    selectSection,
    openTitle,
    openSearchResult,
    watch,
    selectEpisode,
  };
}
