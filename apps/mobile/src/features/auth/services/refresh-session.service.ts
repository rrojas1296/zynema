import { authTransport, assertCurrentSession } from "@/features/auth/services/auth-transport";
import type { SessionContext } from "@/stores/auth-store";
import { sessionSchema } from "@/types/auth";
import type { HttpResponse } from "@/types/http";

export async function refreshSessionService(refreshToken: string, context: SessionContext) {
  const { data } = await authTransport(context).post<HttpResponse<unknown>>(
    "/auth/refresh",
    { refreshToken },
    { signal: context.signal },
  );
  assertCurrentSession(context);
  return sessionSchema.parse(data.data);
}
