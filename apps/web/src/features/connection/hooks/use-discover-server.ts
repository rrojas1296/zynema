import { useQuery, useMutation } from "@tanstack/react-query";
import { discoverServerService } from "@/features/connection/services/discover-server.service";
import { useConnectionStore } from "@/stores/connection-store";
import { normalizeServerUrl } from "@/features/connection/utils/server-url";

export function discoveryKey(url: string | null) {
  return ["server", "discovery", url] as const;
}

export function useDiscoverServer() {
  const url = useConnectionStore((state) => state.url);
  return useQuery({
    queryKey: discoveryKey(url),
    queryFn: ({ signal }) => discoverServerService(normalizeServerUrl(url ?? ""), signal),
    enabled: Boolean(url),
  });
}

export function useCheckServer() {
  return useMutation({ mutationFn: (url: string) => discoverServerService(url) });
}
