import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Profile } from "@/features/profiles/types/profile";
import type { Card, OpenTitle } from "@/features/catalog/types/catalog";
import type { WatchTitle } from "@/features/catalog/types/watch-title";
import { RequestStatus } from "@/shared/components/request-status";
import { useTitleDetails } from "@/features/catalog/hooks/use-title-details";
import { DetailContent } from "@/features/catalog/components/detail-content";

export function DetailScreen({
  item,
  episodeId,
  focusedEpisodeId,
  api,
  profile,
  watch,
  open,
}: {
  item: Card;
  episodeId?: string;
  focusedEpisodeId?: string;
  api: AuthenticatedClient;
  profile: Profile;
  watch: WatchTitle;
  open: OpenTitle;
}) {
  const state = useTitleDetails(api, item, profile.id);
  if (!state.value) return <RequestStatus error={state.error} retry={state.retry} />;
  return (
    <DetailContent
      item={state.value}
      {...{ episodeId, focusedEpisodeId, api, profile, watch, open }}
    />
  );
}
