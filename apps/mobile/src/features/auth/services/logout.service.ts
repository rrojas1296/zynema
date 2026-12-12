import axios from "axios";
import { normalizeServerUrl } from "@/features/servers/utils/server-url";
import type { SavedServer } from "@/stores/server-store";

// Independent of the now-cancelled local session. Revocation is best effort; local cleanup isn't.
export async function logoutService(
  server: SavedServer,
  accessToken: string,
  allowLocalHttp: boolean,
): Promise<void> {
  const url = normalizeServerUrl(server.url, allowLocalHttp);
  await axios.post(`${url}/api/auth/logout`, undefined, {
    timeout: 8_000,
    withCredentials: false,
    maxRedirects: 0,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}
