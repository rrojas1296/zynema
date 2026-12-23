import { useEffect } from "react";
import { detectPlatform } from "@/shared/platform/tv-platform";

// Reveal the hero, rather than only its action. Exceptionally tall heroes still
// scroll just enough to keep the focused action visible.
function revealHomeHero(element: HTMLElement, content: HTMLElement) {
  const padding = parseFloat(getComputedStyle(content).scrollPaddingBottom) || 0;
  const top = Math.max(
    0,
    content.scrollTop +
      element.getBoundingClientRect().bottom -
      content.getBoundingClientRect().bottom +
      padding,
  );
  const moved = Math.abs(content.scrollTop - top) > 1;
  content.scrollTop = top;
  return moved;
}

export function useRemote(onBack: () => boolean) {
  useEffect(() => {
    function point() {
      document.documentElement.dataset.tvInput = "pointer";
    }
    function navigate(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      document.documentElement.dataset.tvInput = "remote";
      if (event.defaultPrevented) return;
      const target = event.composedPath()[0];
      if (!(target instanceof HTMLElement) || event.isComposing) return;
      const editing = target.matches(
        'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea, select, [contenteditable="true"]',
      );
      if (
        event.key === "Enter" &&
        target.matches('input[data-focus][type="checkbox"], input[data-focus][type="radio"]')
      ) {
        event.preventDefault();
        if (!event.repeat) target.click();
        return;
      }
      // All open dialogs in the TV app are opened with showModal().
      const modal = target.closest<HTMLDialogElement>("dialog[open]");
      const hardwareBack = event.key === "BrowserBack" || [10009, 461].includes(event.keyCode);
      if (modal && event.key === "Escape") return; // Native dialog dismisses and restores focus.
      if (hardwareBack || (!editing && event.key === "Escape")) {
        if (event.repeat) {
          event.preventDefault();
          return;
        }
        if (modal) {
          event.preventDefault();
          modal.close();
        } else if (onBack()) event.preventDefault();
        else if (detectPlatform() === "webos" && event.keyCode === 461) {
          event.preventDefault();
          window.close();
        }
        return;
      }
      const direction = event.key;
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(direction)) return;
      if (
        target.matches("select") ||
        ((editing || target.matches('input[type="range"]')) && /Left|Right/.test(direction))
      )
        return;
      const scope = target.closest<HTMLElement>("[data-remote-scope]");
      if (!scope) return;
      if (!target.matches("[data-focus]")) {
        const first = scope.querySelector<HTMLElement>("[data-focus]:not(:disabled)");
        if (first) {
          event.preventDefault();
          first.focus();
        }
        return;
      }
      const homeHero = scope.querySelector<HTMLElement>("[data-home-hero]");
      const homeContent = homeHero?.closest("main");
      const upInHome = direction === "ArrowUp" && homeContent?.contains(target);
      const fromHero = homeHero?.contains(target);
      if (upInHome && fromHero && homeContent && revealHomeHero(target, homeContent)) {
        event.preventDefault();
        return;
      }
      const hasHeroAction = homeHero?.querySelector("[data-focus]:not(:disabled)");
      const from = target.getBoundingClientRect();
      const horizontal = direction === "ArrowLeft" || direction === "ArrowRight";
      const forward = direction === "ArrowRight" || direction === "ArrowDown";
      let best:
        | { element: HTMLElement; score: number; offset: number; aligned: boolean }
        | undefined;
      for (const element of scope.querySelectorAll<HTMLElement>("[data-focus]:not(:disabled)")) {
        if (
          element === target ||
          (upInHome && !fromHero && hasHeroAction && element.closest("[data-tv-navigation]")) ||
          element.closest("[hidden], [inert], dialog:not([open])") ||
          (element.checkVisibility && !element.checkVisibility({ visibilityProperty: true }))
        )
          continue;
        const to = element.getBoundingClientRect();
        if (!to.width || !to.height) continue;
        const gap = horizontal
          ? forward
            ? to.left - from.right
            : from.left - to.right
          : forward
            ? to.top - from.bottom
            : from.top - to.bottom;
        if (gap < -2) continue;
        const [start, end, otherStart, otherEnd] = horizontal
          ? [from.top, from.bottom, to.top, to.bottom]
          : [from.left, from.right, to.left, to.right];
        const aligned = Math.min(end, otherEnd) > Math.max(start, otherStart);
        const offset = Math.abs(start + end - otherStart - otherEnd) / 2;
        const score = Math.max(0, gap) + (aligned ? 0 : 2 * offset);
        if (
          !best ||
          (aligned && !best.aligned) ||
          (aligned === best.aligned &&
            (score < best.score || (score === best.score && offset < best.offset)))
        ) {
          best = { element, score, offset, aligned };
        }
      }
      if (best) {
        event.preventDefault();
        best.element.focus({ preventScroll: true });
        if (homeContent && homeHero?.contains(best.element)) {
          revealHomeHero(best.element, homeContent);
        } else {
          best.element.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
      } else if (target.matches('input[type="radio"]')) {
        // Native radio navigation would commit a preference without pressing OK.
        event.preventDefault();
      }
    }
    window.addEventListener("keydown", navigate);
    window.addEventListener("pointermove", point);
    return () => {
      window.removeEventListener("keydown", navigate);
      window.removeEventListener("pointermove", point);
    };
  }, [onBack]);
}
