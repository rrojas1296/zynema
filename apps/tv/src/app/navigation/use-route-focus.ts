import { useLayoutEffect, type RefObject } from "react";
import type { Entry, Stage } from "./routes";

const preferred: Partial<Record<Stage, string>> = {
  home: "hero-play",
  detail: "play",
  player: "player-toggle",
  search: "search-key:0",
  subscription: "subscription-refresh",
};

function controls(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>("[data-focus]:not(:disabled)")).filter(
    (item) => !item.closest("dialog:not([open])"),
  );
}

export function useRouteFocus(
  view: RefObject<HTMLDivElement | null>,
  content: RefObject<HTMLElement | null>,
  entry: Entry,
  stage: Stage,
  profileId?: string,
) {
  useLayoutEffect(() => {
    const root = view.current;
    if (!root) return;
    const region = content.current ?? root;
    const wanted =
      stage === "profiles" ? (profileId ? `profile:${profileId}` : undefined) : entry.focus;
    content.current?.scrollTo({ top: entry.scroll ?? 0 });
    region.focus({ preventScroll: true });

    // A user who moves focus while data loads retains control of it.
    function restore() {
      if (document.activeElement !== region && document.activeElement !== document.body)
        return true;
      const all = controls(root!);
      const match = all.find((item) => item.dataset.focus === wanted);
      if (!match && region.querySelector("[data-loading]")) return false;
      const items = region === root ? all : controls(region);
      const selection =
        stage === "settings"
          ? items.find(
              (item) => item instanceof HTMLInputElement && item.type === "radio" && item.checked,
            )
          : undefined;
      const target =
        match ??
        selection ??
        items.find((item) => item.dataset.focus === preferred[stage]) ??
        items[0] ??
        all[0];
      if (!target) return false;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "nearest", inline: "nearest" });
      return true;
    }
    if (restore()) return;
    const observer = new MutationObserver(() => {
      if (restore()) observer.disconnect();
    });
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled"],
    });
    return () => observer.disconnect();
  }, [entry, profileId, stage, view, content]);
}
