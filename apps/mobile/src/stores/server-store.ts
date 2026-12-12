import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { z } from "zod";
import { normalizeServerUrl } from "@/features/servers/utils/server-url";

export interface SavedServer {
  id: string;
  url: string;
  name: string;
}
export function serverIdentity(server: SavedServer): string {
  return `${server.url}|${server.id}`;
}

const savedServerSchema = z.object({
  id: z.uuid(),
  url: z.string().max(2048),
  name: z.string().trim().min(1).max(200),
});
const preferencesSchema = z.object({
  version: z.literal(1),
  servers: z.array(savedServerSchema),
  activeKey: z.string().nullable(),
  localHttpOrigins: z.array(z.string().max(2048)),
});
const storageKey = "zynema.mobile.servers.v1";
let hydration: Promise<void> | undefined;
let writes: Promise<void> = Promise.resolve();

interface ServerState {
  activeServer: SavedServer | null;
  servers: SavedServer[];
  localHttpOrigins: string[];
  hydrated: boolean;
  hydrate(): Promise<void>;
  // Session orchestration owns activation/disconnection, not screens or routes.
  setActiveServer(server: SavedServer | null, allowLocalHttp?: boolean): Promise<void>;
  forgetServer(server: SavedServer): Promise<void>;
}

function persist(): Promise<void> {
  const { servers, activeServer, localHttpOrigins } = useServerStore.getState();
  const value = JSON.stringify({
    version: 1,
    servers,
    activeKey: activeServer ? serverIdentity(activeServer) : null,
    localHttpOrigins,
  });
  const pending = writes.catch(() => undefined).then(() => AsyncStorage.setItem(storageKey, value));
  writes = pending;
  return pending;
}

export const useServerStore = create<ServerState>()((set, get) => ({
  activeServer: null,
  servers: [],
  localHttpOrigins: [],
  hydrated: false,
  hydrate: () => {
    if (get().hydrated) return Promise.resolve();
    if (hydration) return hydration;
    hydration = (async () => {
      const raw = await AsyncStorage.getItem(storageKey); // I/O failures remain retryable.
      if (raw === null) {
        set({ hydrated: true });
        return;
      }
      let decoded: unknown;
      try {
        decoded = JSON.parse(raw);
      } catch {
        decoded = null;
      }
      const parsed = preferencesSchema.safeParse(decoded);
      if (!parsed.success) {
        await AsyncStorage.removeItem(storageKey);
        set({ activeServer: null, servers: [], localHttpOrigins: [], hydrated: true });
        return;
      }
      const grants = parsed.data.localHttpOrigins.filter((origin) => {
        try {
          return origin.startsWith("http://") && normalizeServerUrl(origin, true) === origin;
        } catch {
          return false;
        }
      });
      const servers: SavedServer[] = [];
      for (const server of parsed.data.servers) {
        try {
          const url = normalizeServerUrl(server.url, grants.includes(server.url));
          if (
            url !== server.url ||
            servers.some((item) => serverIdentity(item) === serverIdentity(server))
          )
            continue;
          servers.push({ ...server, url });
        } catch {
          /* Never trust persisted addresses or implicit insecure consent. */
        }
      }
      const activeServer =
        servers.find((server) => serverIdentity(server) === parsed.data.activeKey) ?? null;
      set({
        servers,
        activeServer,
        localHttpOrigins: grants.filter((url) => servers.some((server) => server.url === url)),
        hydrated: true,
      });
    })().finally(() => {
      hydration = undefined;
    });
    return hydration;
  },
  setActiveServer: async (value, allowLocalHttp = false) => {
    await get().hydrate();
    if (value === null) {
      set({ activeServer: null });
      await persist();
      return;
    }
    const parsed = savedServerSchema.parse(value);
    const consent = allowLocalHttp || get().localHttpOrigins.includes(parsed.url);
    const server = { ...parsed, url: normalizeServerUrl(parsed.url, consent) };
    const servers = [
      server,
      ...get().servers.filter((item) => serverIdentity(item) !== serverIdentity(server)),
    ];
    const localHttpOrigins = [
      ...new Set([
        ...get().localHttpOrigins,
        ...(server.url.startsWith("http://") && consent ? [server.url] : []),
      ]),
    ].filter((url) => servers.some((item) => item.url === url));
    set({ activeServer: server, servers, localHttpOrigins });
    await persist();
  },
  forgetServer: async (server) => {
    const active = get().activeServer;
    if (active && serverIdentity(active) === serverIdentity(server))
      throw new Error("DISCONNECT_FIRST");
    set((state) => ({
      servers: state.servers.filter((item) => serverIdentity(item) !== serverIdentity(server)),
    }));
    set((state) => ({
      localHttpOrigins: state.localHttpOrigins.filter((url) =>
        state.servers.some((item) => item.url === url),
      ),
    }));
    await persist();
  },
}));
