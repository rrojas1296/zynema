import { Progress } from "@/components/ui/progress";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { CatalogImage } from "@/features/catalog/components/catalog-image";
import type { MediaCard } from "@/features/catalog/types/catalog.types";
import { mediaPath } from "@/features/catalog/utils/media-links";

export function MediaTile({
  item,
  variant = "landscape",
}: {
  item: MediaCard;
  variant?: "poster" | "landscape";
}) {
  const { t } = useTranslation();
  const poster = variant === "poster";
  const episode = poster ? undefined : item.episode;
  return (
    <Link
      to={mediaPath(item.type, item.id)}
      className="group block min-w-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
    >
      <div className="relative overflow-hidden rounded-xl bg-secondary">
        <CatalogImage
          src={poster ? item.poster : (episode?.still ?? item.backdrop)}
          fallbackSrc={
            poster ? item.backdrop : episode?.still ? (item.backdrop ?? item.poster) : item.poster
          }
          className={poster ? "aspect-[2/3]" : "aspect-video"}
          imageClassName="motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:scale-[1.03]"
        />
        {typeof item.progress === "number" && item.progress > 0 ? (
          <Progress
            max={1}
            value={item.progress}
            aria-label={item.title}
            className="absolute inset-x-0 bottom-0 h-1 rounded-none"
          />
        ) : null}
      </div>
      <div className="space-y-1 px-0.5 pt-3 pb-1">
        <p className="line-clamp-2 text-sm leading-5 font-medium text-foreground/90 group-hover:text-foreground">
          {item.title}
        </p>
        {episode ? (
          <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">
            {t("catalog.season", { number: episode.season })} ·{" "}
            {t("catalog.episode", { number: episode.number })}
            {episode.title ? ` · ${episode.title}` : ""}
          </p>
        ) : null}
        {item.year ? (
          <p className="text-xs tabular-nums text-muted-foreground">{item.year}</p>
        ) : null}
      </div>
    </Link>
  );
}
