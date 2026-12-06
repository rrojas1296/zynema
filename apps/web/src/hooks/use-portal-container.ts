import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

// Portals must remain inside the fullscreen element to stay visible above video controls.
export function usePortalContainer() {
  return (
    useSyncExternalStore(
      subscribe,
      () => document.fullscreenElement,
      () => null,
    ) ?? undefined
  );
}
