import { useState } from "react";
import type { Details, Episode } from "@/features/catalog/types/catalog";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { WatchTitle } from "@/features/catalog/types/watch-title";
import { describe } from "@/shared/http/api-error";
import { setTitleFavorite } from "@/features/catalog/services/catalog-service";

export function useDetailContent({
  item,
  episodeId,
  api,
  profileId,
  watch,
}: {
  item: Details;
  episodeId?: string;
  api: AuthenticatedClient;
  profileId: string;
  watch: WatchTitle;
}) {
  const [favorite, setFavorite] = useState(item.favorite);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [season, setSeason] = useState(
    () =>
      item.seasons.find((entry) => entry.episodes.some((episode) => episode.id === episodeId))
        ?.id ?? item.seasons[0]?.id,
  );
  const episodes = item.seasons.flatMap((entry) => entry.episodes);
  const selected =
    episodes.find((episode) => episode.id === episodeId) ??
    episodes.find((episode) =>
      item.progress.some(
        (progress) =>
          progress.episodeId === episode.id && !progress.completed && progress.position > 0,
      ),
    ) ??
    episodes[0];
  const resume = item.progress.some(
    (progress) =>
      progress.episodeId === (selected?.id ?? null) && !progress.completed && progress.position > 0,
  );
  function playEpisode(episode: Episode) {
    watch(item.title, "episode", episode.id, item.seasons);
  }
  async function toggleFavorite() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const result = await setTitleFavorite(api, profileId, item.id, !favorite);
      setFavorite(result.favorite);
    } catch (error) {
      setError(describe(error));
    } finally {
      setSaving(false);
    }
  }
  return {
    favorite,
    saving,
    error,
    season,
    setSeason,
    selected,
    resume,
    playEpisode,
    toggleFavorite,
  };
}
