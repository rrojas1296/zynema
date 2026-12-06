import { api } from "@/lib/axios";
import type {
  PlaybackSource,
  PlaybackTarget,
  SaveProgress,
  Source,
  VideoVersion,
} from "@/features/player/types/playback.types";
import type { HttpResponse } from "@/types/http.types";

export async function markWatchedService(input: PlaybackTarget & { completed: boolean }) {
  const { data } = await api.put<HttpResponse<{ completed: boolean }>>("/playback/watched", input);
  return data;
}

export async function fetchVersionsService(params: PlaybackTarget, signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<VideoVersion[]>>("/playback/versions", {
    params,
    signal,
  });
  return data;
}

export async function fetchPlaybackService(
  payload: PlaybackTarget & { fileId: string; previousId?: string },
) {
  const { data } = await api.post<HttpResponse<PlaybackSource>>("/playback", payload);
  return data;
}

export async function playbackHeartbeatService(payload: { sessionId: string; renew: boolean }) {
  const { data } = await api.post<HttpResponse<Source | null>>("/playback/heartbeat", payload);
  return data;
}

export async function saveWatchProgressService(payload: SaveProgress) {
  await api.post<void>("/playback/progress", payload);
}

export async function endPlaybackService(sessionId: string) {
  await api.post<void>("/playback/end", { sessionId });
}
