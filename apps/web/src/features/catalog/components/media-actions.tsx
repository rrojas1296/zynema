import { Bookmark, Check, Info, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { WatchStatusButton } from "@/features/catalog/components/watch-status-button";
import { useSetFavorite } from "@/features/catalog/hooks/use-catalog";
import type { Details } from "@/features/catalog/types/catalog.types";
import { mediaPath, watchPath } from "@/features/catalog/utils/media-links";
import { useAuthStore } from "@/stores/auth-store";

export function MediaActions({
  detail,
  showDetails = false,
}: {
  detail: Details;
  showDetails?: boolean;
}) {
  const { t } = useTranslation();
  const profileId = useAuthStore((state) => state.profileId);
  const favorite = useSetFavorite();
  const episodes = detail.seasons.flatMap((season) => season.episodes);
  const pending = detail.progress.find((entry) => !entry.completed && entry.position > 0);
  const completed = new Set(
    detail.progress.filter((entry) => entry.completed).map((entry) => entry.episodeId),
  );
  const selected =
    episodes.find((episode) => episode.id === pending?.episodeId) ??
    episodes.find((episode) => !completed.has(episode.id)) ??
    episodes[0];
  const target =
    detail.type === "MOVIE"
      ? watchPath("movie", detail.id)
      : selected
        ? watchPath("episode", selected.id, detail.id)
        : null;
  const resuming =
    detail.type === "MOVIE"
      ? detail.progress.some((entry) => !entry.episodeId && !entry.completed && entry.position > 0)
      : Boolean(selected && pending?.episodeId === selected.id);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {target ? (
          <Button
            asChild
            className="h-12 rounded-md bg-white px-7 text-base font-semibold text-black hover:bg-white/80 sm:h-13 sm:px-8"
          >
            <Link to={target}>
              <Play aria-hidden="true" className="fill-current" />
              {t(resuming ? "catalog.resume" : "player.play")}
            </Link>
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">{t("catalog.unavailable")}</p>
        )}
        <Button
          type="button"
          variant="outline"
          className="h-12 rounded-md border-white/30 bg-white/10 px-5 text-white backdrop-blur-sm hover:bg-white/20 hover:text-white sm:h-13"
          aria-pressed={detail.favorite}
          disabled={favorite.isPending || !profileId}
          onClick={() => {
            if (profileId)
              favorite.mutate({ mediaId: detail.id, profileId, favorite: !detail.favorite });
          }}
        >
          {detail.favorite ? <Check aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
          {t(detail.favorite ? "catalog.removeFavorite" : "catalog.addFavorite")}
        </Button>
        {showDetails ? (
          <Button
            asChild
            variant="outline"
            className="h-12 rounded-md bg-white/20 px-5 text-base font-semibold text-white backdrop-blur-sm hover:bg-white/30 sm:h-13"
          >
            <Link to={mediaPath(detail.type, detail.id)}>
              <Info aria-hidden="true" />
              {t("catalog.details")}
            </Link>
          </Button>
        ) : detail.type === "MOVIE" ? (
          <WatchStatusButton
            kind="movie"
            id={detail.id}
            completed={Boolean(detail.progress.find((entry) => !entry.episodeId)?.completed)}
          />
        ) : null}
      </div>
      <Feedback error={favorite.error} />
    </div>
  );
}
