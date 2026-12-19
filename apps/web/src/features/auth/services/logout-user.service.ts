import { api } from "@/lib/axios";
import { useConnectionStore } from "@/stores/connection-store";
import { usesWebSession, withWebSessionLock } from "@/features/auth/utils/web-session";

export async function logoutUserService(): Promise<void> {
  if (usesWebSession(useConnectionStore.getState().url)) {
    await withWebSessionLock(() => api.post<void>("/auth/web/logout", null, { timeout: 8_000 }));
    return;
  }
  await api.post<void>("/auth/logout", null, { timeout: 3_000 });
}
