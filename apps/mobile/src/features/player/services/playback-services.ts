import { api } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useServerStore } from "@/stores/server-store";
import type { HttpResponse } from "@/types/http";
import type {
  PlaybackSource,
  PlaybackTarget,
  PlayerContext,
  PlayerLocale,
  SaveProgress,
  SeriesDetails,
  Source,
  VideoVersion,
} from "../types/playback.types";

export function contextIsCurrent(context: PlayerContext) {
  const server = useServerStore.getState().activeServer;
  const auth = useAuthStore.getState();
  return (
    server?.id === context.serverId &&
    server.url === context.serverUrl &&
    auth.account?.id === context.accountId &&
    auth.profileId === context.profileId &&
    auth.status === "authenticated"
  );
}

// Never issue delayed cleanup/heartbeat using credentials of a different server/profile.
// If the context changed, the old server's 75-second session lease expires naturally.
export function createPlaybackServices(context: PlayerContext) {
  const guard = () => {
    if (!contextIsCurrent(context)) throw new Error("PLAYER_CONTEXT_CHANGED");
  };
  return {
    async versions(target: PlaybackTarget, signal?: AbortSignal) {
      guard();
      const { data } = await api.get<HttpResponse<VideoVersion[]>>("/playback/versions", {
        params: target,
        signal,
      });
      return data.data;
    },
    async series(mediaId: string, locale: PlayerLocale, signal?: AbortSignal) {
      guard();
      const { data } = await api.get<HttpResponse<SeriesDetails>>(
        `/series/${encodeURIComponent(mediaId)}`,
        {
          params: { locale, profileId: context.profileId },
          signal,
        },
      );
      return data.data;
    },
    async authorize(input: PlaybackTarget & { fileId: string; previousId?: string }) {
      guard();
      const { data } = await api.post<HttpResponse<PlaybackSource>>("/playback", input);
      return data.data;
    },
    async heartbeat(input: { sessionId: string; renew: boolean }) {
      guard();
      const { data } = await api.post<HttpResponse<Source | null>>("/playback/heartbeat", input);
      return data.data;
    },
    async progress(input: SaveProgress) {
      guard();
      await api.post("/playback/progress", input);
    },
    async end(sessionId: string) {
      guard();
      await api.post("/playback/end", { sessionId });
    },
  };
}
export type PlaybackServices = ReturnType<typeof createPlaybackServices>;
