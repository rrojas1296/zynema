import { useAuthStore } from "@/stores/auth-store";
import { useServerStore } from "@/stores/server-store";
import { useSettingsStore } from "@/stores/settings-store";
import { queryKeys } from "@/lib/query-keys";
import { usePreferences } from "@/features/settings/hooks/use-preferences";

export function useCatalogScope() {
  const server = useServerStore((state) => state.activeServer);
  const profileId = useAuthStore((state) => state.profileId);
  const status = useAuthStore((state) => state.status);
  const language = useSettingsStore((state) => state.language);
  const preferences = usePreferences();
  const locale = preferences.data?.metadataLocale ?? language;
  const serverId = server ? JSON.stringify([server.id, server.url]) : "";
  const root = [...queryKeys.scope(serverId, profileId ?? undefined), "catalog"] as const;
  return {
    serverId,
    profileId: profileId ?? "",
    locale,
    root,
    enabled: Boolean(server && profileId && status === "authenticated"),
  };
}
