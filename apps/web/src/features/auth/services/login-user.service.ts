import { api } from "@/lib/axios";
import { useConnectionStore } from "@/stores/connection-store";
import { usesWebSession, withWebSessionLock } from "@/features/auth/utils/web-session";
import type { HttpResponse } from "@/types/http.types";
import type { LoginUserRequest, Session } from "@/features/auth/types/auth.types";

export async function loginUserService(payload: LoginUserRequest) {
  if (usesWebSession(useConnectionStore.getState().url)) {
    return withWebSessionLock(async () => {
      const { data } = await api.post<HttpResponse<Session>>("/auth/web/login", payload);
      return data;
    });
  }
  const { data } = await api.post<HttpResponse<Session>>("/auth/login", payload);
  return data;
}
