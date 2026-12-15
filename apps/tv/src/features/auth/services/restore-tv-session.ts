import { discover } from "@/features/server/services/discover-server";
import { savedServer } from "@/features/server/store/server-storage";
import { clearSession, readSession, withSessionLock } from "../store/session-vault";
import type { Account } from "../types/session";
import { isRejectedSession } from "./session-validation";
import { TvSessionClient } from "./tv-session-client";

export function forgetTvSession() {
  return withSessionLock(clearSession);
}

export function restoreTvSession(
  onAccount: (account: Account | null) => void,
  signal: AbortSignal,
) {
  return withSessionLock(async () => {
    const saved = await readSession().catch(() => null); // Some TV origins cannot open IndexedDB.
    if (!saved || signal.aborted) return null;
    const chosen = savedServer();
    if (chosen && saved.url !== chosen) {
      await clearSession();
      return null;
    }
    const server = await discover(saved.url, signal);
    if (signal.aborted) return null;
    if (server.id !== saved.serverId) {
      await clearSession();
      return { server, client: null };
    }
    const client = new TvSessionClient(server, onAccount);
    try {
      if (await client.restore(saved, signal)) return { server, client };
      return null;
    } catch (error) {
      if (!signal.aborted && isRejectedSession(error)) {
        await clearSession();
        return { server, client: null };
      }
      throw error;
    }
  });
}
