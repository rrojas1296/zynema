import { useCallback, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { createVideoPlayer, type VideoPlayer } from "expo-video";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import type { PlayerContext } from "../types/playback.types";
import { initialPlayerState, PlayerSession } from "../services/player-session";
import { usePlaybackMutations } from "./use-playback-requests";

export function usePlayerSession(context: PlayerContext) {
  const requests = usePlaybackMutations(context);
  const client = useQueryClient();
  const [owner, setOwner] = useState<{ player: VideoPlayer; session: PlayerSession } | null>(null);
  const [state, setState] = useState(initialPlayerState);
  const { serverId, serverUrl, profileId } = context;
  useFocusEffect(
    useCallback(() => {
      // Explicit ownership ensures focus loss (not only unmount) ends the lease and
      // listeners/progress are detached before releasing the native SharedObject.
      const player = createVideoPlayer(null);
      const invalidate = () => {
        // Includes home + details, regardless of the catalog's resource suffixes.
        void client.invalidateQueries({
          queryKey: queryKeys.scope(JSON.stringify([serverId, serverUrl]), profileId),
        });
      };
      const session = new PlayerSession(player, requests, serverUrl, setState, invalidate);
      setState({ ...initialPlayerState });
      setOwner({ player, session });
      session.setBackground(AppState.currentState !== null && AppState.currentState !== "active");
      const subscription = AppState.addEventListener("change", (next) =>
        session.setBackground(next !== "active"),
      );
      return () => {
        subscription.remove();
        setOwner(null);
        setState({ ...initialPlayerState });
        session.dispose();
        player.release();
      };
    }, [requests, client, serverId, serverUrl, profileId]),
  );
  return { ...owner, state };
}
