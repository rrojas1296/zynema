import { useMutation } from "@tanstack/react-query";
import { savePreferences } from "@/features/settings/services/preferences.service";
import { queryKeys } from "@/lib/query-keys";
import { queryClient } from "@/lib/query-client";
import { useServerStore } from "@/stores/server-store";
import { useSettingsStore } from "@/stores/settings-store";

export function useSavePreferences() {
  const server = useServerStore((state) => state.activeServer);
  const key = [
    ...queryKeys.scope(server ? JSON.stringify([server.id, server.url]) : undefined),
    "preferences",
  ];
  return useMutation({
    mutationFn: savePreferences,
    onSuccess: async (preferences) => {
      await queryClient.cancelQueries({ queryKey: key, exact: true });
      const active = useServerStore.getState().activeServer;
      if (active?.id !== server?.id || active?.url !== server?.url) return;
      queryClient.setQueryData(key, preferences);
      useSettingsStore.getState().setLanguage(preferences.locale);
      useSettingsStore.getState().setAutoplay(preferences.autoplay);
      void queryClient.invalidateQueries({
        predicate: (query) => query.queryKey.includes("home") || query.queryKey.includes("details"),
      });
    },
  });
}
