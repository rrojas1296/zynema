import { useEffect } from "react";
import { usePreferences } from "@/features/settings/hooks/use-preferences";
import { useSettingsStore } from "@/stores/settings-store";

export function SessionPreferences() {
  const { data } = usePreferences();
  useEffect(() => {
    if (!data) return;
    useSettingsStore.getState().setLanguage(data.locale);
    useSettingsStore.getState().setAutoplay(data.autoplay);
  }, [data]);
  return null;
}
