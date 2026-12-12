import axios from "axios";
import { z } from "zod";
import { normalizeServerUrl } from "@/features/servers/utils/server-url";
import type { HttpResponse } from "@/types/http";

const identitySchema = z.object({
  product: z.literal("Zynema"),
  apiVersion: z.literal(1),
  id: z.uuid().nullable(),
  name: z.string().trim().min(1).max(200),
  description: z.string().nullable(),
  logo: z.string().nullable(),
});
const setupSchema = z.object({ configured: z.boolean() });
const healthSchema = z.object({ healthy: z.literal(true) });
export type ServerDiscovery = z.infer<typeof identitySchema> & { configured: boolean };

export async function discoverServerService(
  raw: string,
  allowLocalHttp = false,
  signal?: AbortSignal,
): Promise<ServerDiscovery> {
  const url = normalizeServerUrl(raw, allowLocalHttp);
  // Never use the bearer client for discovery, including when reconnecting to a saved server.
  const discovery = axios.create({
    baseURL: `${url}/api`,
    timeout: 8_000,
    withCredentials: false,
    maxRedirects: 0,
  });
  const [health, info, setup] = await Promise.all([
    discovery.get<HttpResponse<unknown>>("/health", { signal }),
    discovery.get<HttpResponse<unknown>>("/server/info", { signal }),
    discovery.get<HttpResponse<unknown>>("/setup/status", { signal }),
  ]);
  const identity = identitySchema.safeParse(info.data.data);
  const status = setupSchema.safeParse(setup.data.data);
  if (
    !healthSchema.safeParse(health.data.data).success ||
    !identity.success ||
    !status.success ||
    Boolean(identity.data.id) !== status.data.configured
  )
    throw new Error("INCOMPATIBLE_SERVER");
  return { ...identity.data, ...status.data };
}
