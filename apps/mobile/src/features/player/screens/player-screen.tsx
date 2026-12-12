import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useAuthStore } from "@/stores/auth-store";
import { serverIdentity, useServerStore } from "@/stores/server-store";
import { usePlayerTranslation } from "../i18n";
import { isUuid } from "../utils/playback";
import { PlayerAction } from "../components/player-action";
import { PlayerFeedback } from "../components/player-feedback";
import { PlayerContent } from "../components/player-content";

export function PlayerScreen() {
  const params = useLocalSearchParams<{
    id?: string | string[];
    kind?: string | string[];
    mediaId?: string | string[];
    title?: string | string[];
  }>();
  const { t } = usePlayerTranslation();
  const server = useServerStore((state) => state.activeServer);
  const account = useAuthStore((state) => state.account);
  const profileId = useAuthStore((state) => state.profileId);
  const status = useAuthStore((state) => state.status);
  const id = typeof params.id === "string" ? params.id : "";
  const mediaId = typeof params.mediaId === "string" ? params.mediaId : "";
  const kind = params.kind;
  const authenticated = server && account && profileId && status === "authenticated";
  const valid =
    isUuid(id) &&
    isUuid(mediaId) &&
    (kind === "movie" || kind === "episode") &&
    (kind !== "movie" || mediaId === id);
  if (!authenticated || !valid)
    return (
      <SafeAreaView className="flex-1 justify-center bg-black p-6">
        <PlayerFeedback title={t(authenticated ? "invalidRoute" : "profileRequired")} />
        <PlayerAction
          label={t("back")}
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace("/");
          }}
        />
      </SafeAreaView>
    );
  return (
    <PlayerContent
      key={`${serverIdentity(server)}:${account.id}:${profileId}`}
      context={{ serverId: server.id, serverUrl: server.url, profileId, accountId: account.id }}
      target={{ id, kind, profileId }}
      mediaId={mediaId}
      title={typeof params.title === "string" ? params.title : undefined}
    />
  );
}
