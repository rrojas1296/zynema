import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { MediaActions } from "@/features/catalog/components/media-actions";
import { useFetchMedia } from "@/features/catalog/hooks/use-catalog";
import type { Locale, MediaCard } from "@/features/catalog/types/catalog.types";
import { mediaPath } from "@/features/catalog/utils/media-links";

export function FeaturedMedia({
  media,
  profileId,
  locale,
}: {
  media: MediaCard;
  profileId: string;
  locale: Locale;
}) {
  const { t } = useTranslation();
  const result = useFetchMedia(media.type, media.id, locale, profileId);
  return result.data ? (
    <MediaActions detail={result.data.data} showDetails />
  ) : (
    <div className="space-y-3">
      {result.isPending ? (
        <p role="status" className="text-sm text-foreground/70">
          {t("common.loading")}
        </p>
      ) : null}
      <Feedback error={result.error} />
      <div className="flex flex-wrap gap-2">
        <Button
          asChild
          variant="outline"
          className="h-12 rounded-md border-white/30 bg-white/15 px-6 text-base text-white hover:bg-white/25 hover:text-white"
        >
          <Link to={mediaPath(media.type, media.id)}>{t("catalog.details")}</Link>
        </Button>
        {result.isError ? (
          <Button variant="ghost" onClick={() => void result.refetch()}>
            {t("common.retry")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
