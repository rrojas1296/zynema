import type { Preferences } from "../types/preferences";

const storageKey = "zynema.tv.preferences.v1";
const defaults: Preferences = { autoplay: false, audio: "es", subtitles: "off" };

export function loadPreferences(): Preferences {
  try {
    const stored = JSON.parse(
      localStorage.getItem(storageKey) ?? "null",
    ) as Partial<Preferences> | null;
    return {
      ...defaults,
      autoplay: typeof stored?.autoplay === "boolean" ? stored.autoplay : defaults.autoplay,
    };
  } catch {
    return defaults;
  }
}
