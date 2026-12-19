import axios from "axios";
import { z } from "zod";
import type { HttpResponse } from "@/types/http.types";

const identity = z.object({
  product: z.literal("Zynema"),
  apiVersion: z.literal(1),
  id: z.uuid().nullable(),
  name: z.string().min(1),
  description: z.string().nullable(),
  logo: z.string().nullable(),
});
const status = z.object({ configured: z.boolean() });
export type ServerIdentity = z.infer<typeof identity> & z.infer<typeof status>;

export async function discoverServerService(
  url: string,
  signal?: AbortSignal,
  timeout = 8_000,
): Promise<ServerIdentity> {
  const discovery = axios.create({ baseURL: `${url}/api`, timeout });
  const [health, info, setup] = await Promise.all([
    discovery.get<HttpResponse<{ healthy: boolean }>>("/health", { signal }),
    discovery.get<HttpResponse<unknown>>("/server/info", { signal }),
    discovery.get<HttpResponse<unknown>>("/setup/status", { signal }),
  ]);
  const details = identity.safeParse(info.data.data);
  const state = status.safeParse(setup.data.data);
  if (
    !health.data.data?.healthy ||
    !details.success ||
    !state.success ||
    Boolean(details.data.id) !== state.data.configured
  )
    throw new Error("INCOMPATIBLE_SERVER");
  return { ...details.data, ...state.data };
}
