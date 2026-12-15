import type { Card } from "@/features/catalog/types/catalog";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Artwork } from "@/shared/components/artwork";

export function TitleTile({
  item,
  origin,
  focusId,
  wide = false,
  open,
}: {
  item: Card;
  origin: string;
  focusId: string;
  wide?: boolean;
  open: () => void;
}) {
  const t = useCopy();
  return (
    <button
      className={`relative block min-w-0 cursor-pointer overflow-hidden rounded-brand border border-ui-line bg-ui-panel text-left hover:border-ui-focus ${wide ? "w-[clamp(10rem,16.5vw,16rem)]" : "w-[clamp(6rem,10.25vw,11rem)]"}`}
      data-focus={focusId}
      onClick={open}
    >
      <Artwork
        image={
          wide
            ? (item.episode?.still ?? item.backdrop ?? item.poster)
            : (item.poster ?? item.backdrop)
        }
        origin={origin}
        className={wide ? "aspect-video" : "aspect-[2/3]"}
      />
      {typeof item.progress === "number" && (
        <span
          className="block h-[.21rem] bg-[#4b365d] [&_i]:block [&_i]:h-full [&_i]:bg-[#ad5dff]"
          aria-hidden="true"
        >
          <i style={{ width: `${Math.max(0, Math.min(item.progress * 100, 100))}%` }} />
        </span>
      )}
      <span className="grid gap-[.18rem] px-2 pt-[.4rem] pb-2 [&_strong]:truncate [&_strong]:text-[.82rem] [&_small]:flex [&_small]:items-center [&_small]:gap-1 [&_small]:text-[.62rem] [&_small]:text-ui-muted">
        <strong>{item.title}</strong>
        <small>
          {item.episode
            ? `${t("T", "S", "T")}${item.episode.season} · E${item.episode.number}`
            : (item.year ??
              (item.type === "MOVIE"
                ? t("Película", "Movie", "Filme")
                : t("Serie", "Series", "Série")))}
        </small>
      </span>
    </button>
  );
}
