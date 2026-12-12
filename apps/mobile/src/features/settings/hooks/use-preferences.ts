import { useQuery } from "@tanstack/react-query";
import { fetchPreferences } from "@/features/settings/services/preferences.service";
import { queryKeys } from "@/lib/query-keys";
import { useServerStore } from "@/stores/server-store";
import { useAuthStore } from "@/stores/auth-store";

export function usePreferences() {
  const server = useServerStore((state) => state.activeServer);
  const authenticated = useAuthStore(
    (state) => state.status === "authenticated" && !state.account?.mustChangePassword,
  );
  return useQuery({
    queryKey: [
      ...queryKeys.scope(server ? JSON.stringify([server.id, server.url]) : undefined),
      "preferences",
    ],
    queryFn: ({ signal }) => fetchPreferences(signal),
    enabled: Boolean(server) && authenticated,
  });
}
