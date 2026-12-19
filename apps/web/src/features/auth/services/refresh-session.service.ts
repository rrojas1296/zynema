import axios from "axios";
import type { Session } from "@/features/auth/types/auth.types";
import type { HttpResponse } from "@/types/http.types";

import { usesWebSession, withWebSessionLock } from "@/features/auth/utils/web-session";
import { queryClient } from "@/lib/query-client";
import { useAuthStore } from "@/stores/auth-store";
import { useConnectionStore } from "@/stores/connection-store";

let refreshing: { revision: number; promise: Promise<void> } | undefined;

export function refreshSession(url: string, revision: number) {
  if (refreshing?.revision === revision) return refreshing.promise;
  const isCurrent = () =>
    useAuthStore.getState().revision === revision && useConnectionStore.getState().url === url;
  const web = usesWebSession(url);
  async function refresh() {
    if (!isCurrent()) return;
    const previous = useAuthStore.getState().session;
    const { data } = await axios.post<HttpResponse<Session>>(
      `${url}/api/auth/${web ? "web/refresh" : "refresh"}`,
      web ? null : { refreshToken: previous?.refreshToken },
      { timeout: 8_000 },
    );
    if (!isCurrent()) return;
    // Another tab can sign in with a different account. Never replay this tab's request as it.
    if (previous && previous.account.id !== data.data.account.id) {
      useAuthStore.getState().clear();
      queryClient.clear();
      return;
    }
    useAuthStore.getState().rotate(data.data);
  }
  const promise = (web ? withWebSessionLock(refresh) : refresh())
    .catch((error: unknown) => {
      if (axios.isAxiosError(error) && error.response?.status === 401 && isCurrent()) {
        const { session, clear } = useAuthStore.getState();
        clear();
        if (session) queryClient.clear();
        return;
      }
      throw error;
    })
    .finally(() => {
      if (refreshing?.revision === revision) refreshing = undefined;
    });
  refreshing = { revision, promise };
  return promise;
}
