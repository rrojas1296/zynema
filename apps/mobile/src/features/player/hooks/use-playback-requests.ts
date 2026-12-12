import { useMemo } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { createPlaybackServices } from "../services/playback-services";
import type { PlaybackTarget, PlayerContext, PlayerLocale } from "../types/playback.types";

export function usePlaybackServices(context: PlayerContext) {
  const { serverId, serverUrl, accountId, profileId } = context;
  return useMemo(
    () => createPlaybackServices({ serverId, serverUrl, accountId, profileId }),
    [serverId, serverUrl, accountId, profileId],
  );
}

export function usePlaybackQueries(
  context: PlayerContext,
  target: PlaybackTarget,
  mediaId: string,
  locale: PlayerLocale,
) {
  const services = usePlaybackServices(context);
  const root = [
    ...queryKeys.scope(JSON.stringify([context.serverId, context.serverUrl]), context.profileId),
    "player",
  ];
  const versions = useQuery({
    queryKey: [...root, "versions", target],
    queryFn: ({ signal }) => services.versions(target, signal),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const series = useQuery({
    queryKey: [...root, "series", mediaId, locale],
    queryFn: ({ signal }) => services.series(mediaId, locale, signal),
    enabled: target.kind === "episode",
    retry: false,
  });
  return { versions, series };
}

export function usePlaybackMutations(context: PlayerContext) {
  const services = usePlaybackServices(context);
  // Authorization is not idempotent: never automatically replay it on failure.
  const authorize = useMutation({ mutationFn: services.authorize, retry: false });
  const heartbeat = useMutation({ mutationFn: services.heartbeat, retry: false });
  const progress = useMutation({ mutationFn: services.progress, retry: false });
  const end = useMutation({ mutationFn: services.end, retry: false });
  return useMemo(
    () => ({
      ...services,
      authorize: authorize.mutateAsync,
      heartbeat: heartbeat.mutateAsync,
      progress: progress.mutateAsync,
      end: end.mutateAsync,
    }),
    [services, authorize.mutateAsync, heartbeat.mutateAsync, progress.mutateAsync, end.mutateAsync],
  );
}
