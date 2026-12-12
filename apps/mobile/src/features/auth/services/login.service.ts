import { discoverServerService } from "@/features/servers/services/discover-server.service";
import { assertCurrentSession, authTransport } from "@/features/auth/services/auth-transport";
import { deviceService } from "@/features/auth/services/device.service";
import { useServerStore } from "@/stores/server-store";
import type { SessionContext } from "@/stores/auth-store";
import { sessionSchema, type LoginInput } from "@/types/auth";
import type { HttpResponse } from "@/types/http";

export async function loginService(input: LoginInput, context: SessionContext) {
  const consent = useServerStore.getState().localHttpOrigins.includes(context.server.url);
  // Revalidate saved identities before submitting ANY credentials, not just on the connect screen.
  const server = await discoverServerService(context.server.url, consent, context.signal);
  assertCurrentSession(context);
  if (!server.configured) throw new Error("SERVER_SETUP_REQUIRED");
  if (server.id !== context.server.id) throw new Error("SERVER_IDENTITY_CHANGED");
  const device = await deviceService();
  assertCurrentSession(context);
  const { data } = await authTransport(context).post<HttpResponse<unknown>>(
    "/auth/login",
    { ...input, device },
    { signal: context.signal },
  );
  assertCurrentSession(context);
  return sessionSchema.parse(data.data);
}
