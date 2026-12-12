import axios from "axios";
import { useAuthStore } from "@/stores/auth-store";
import { useServerStore } from "@/stores/server-store";

// Re-check at request time as well as render time: retries and mutations can outlive an observer.
export function assertCatalogScope(scope: {
  serverId: string;
  profileId: string;
  enabled: boolean;
}) {
  const server = useServerStore.getState().activeServer;
  const auth = useAuthStore.getState();
  const serverId = server ? JSON.stringify([server.id, server.url]) : "";
  if (
    !scope.enabled ||
    serverId !== scope.serverId ||
    auth.profileId !== scope.profileId ||
    auth.status !== "authenticated"
  ) {
    throw new axios.CanceledError("CATALOG_SCOPE_CHANGED");
  }
}
