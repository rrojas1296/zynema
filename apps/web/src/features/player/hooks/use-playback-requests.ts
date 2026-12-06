import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  endPlaybackService,
  fetchPlaybackService,
  fetchVersionsService,
  playbackHeartbeatService,
  saveWatchProgressService,
  markWatchedService,
} from "@/features/player/services/playback-services";

export function useMarkWatched() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: markWatchedService,
    onSuccess: async () => {
      await Promise.all(
        [["media"], ["home"]].map((queryKey) => client.invalidateQueries({ queryKey })),
      );
    },
  });
}
import type { PlaybackTarget } from "@/features/player/types/playback.types";

export function useFetchVersions(target: PlaybackTarget) {
  return useQuery({
    queryKey: ["playback", "versions", target],
    queryFn: ({ signal }) => fetchVersionsService(target, signal),
    enabled: Boolean(target.profileId && target.id),
  });
}

export function useLoadVersions() {
  const client = useQueryClient();
  return (target: PlaybackTarget) =>
    client.fetchQuery({
      queryKey: ["playback", "versions", target],
      queryFn: ({ signal }) => fetchVersionsService(target, signal),
    });
}
export function useFetchPlayback() {
  return useMutation({ mutationFn: fetchPlaybackService });
}
export function usePlaybackHeartbeat() {
  return useMutation({ mutationFn: playbackHeartbeatService });
}
export function useSaveWatchProgress() {
  return useMutation({ mutationFn: saveWatchProgressService });
}
export function useEndPlayback() {
  return useMutation({ mutationFn: endPlaybackService });
}
