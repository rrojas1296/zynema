import { useEffect, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { discoverServerService } from "@/features/servers/services/discover-server.service";
import { normalizeServerUrl } from "@/features/servers/utils/server-url";
import { connectServer } from "@/lib/session";
import { useAuthStore } from "@/stores/auth-store";
import { useServerStore } from "@/stores/server-store";

interface ConnectInput {
  url: string;
  allowLocalHttp?: boolean;
  expectedId?: string;
}
let attempt = 0;
export function useConnectServer() {
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  return useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async ({ url: raw, allowLocalHttp = false, expectedId }: ConnectInput) => {
      controller.current?.abort();
      const cancellation = new AbortController();
      controller.current = cancellation;
      const ownAttempt = ++attempt;
      const revision = useAuthStore.getState().revision;
      await useServerStore.getState().hydrate();
      // Previously saved consent applies to exactly the same canonical origin, never another host.
      let url: string;
      try {
        url = normalizeServerUrl(raw, allowLocalHttp);
      } catch (error: unknown) {
        const saved = useServerStore.getState().localHttpOrigins.find((origin) => origin === raw);
        if (!saved) throw error;
        url = normalizeServerUrl(saved, true);
      }
      const consent = allowLocalHttp || useServerStore.getState().localHttpOrigins.includes(url);
      const server = await discoverServerService(url, consent, cancellation.signal);
      if (
        cancellation.signal.aborted ||
        ownAttempt !== attempt ||
        revision !== useAuthStore.getState().revision
      )
        throw new axios.CanceledError("CONNECTION_CHANGED");
      if (!server.configured || !server.id) throw new Error("SERVER_SETUP_REQUIRED");
      if (expectedId && expectedId !== server.id) throw new Error("SERVER_IDENTITY_CHANGED");
      const saved = { id: server.id, name: server.name, url };
      await connectServer(saved, consent);
      return saved;
    },
  });
}
