import { Film, Star, Tv } from "lucide-react";
import type { Card } from "@/features/catalog/types/catalog";
import { useCopy, useLocales } from "@/features/settings/hooks/use-locales";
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
  const { locale } = useLocales();
  const movie = item.type === "MOVIE";
  const Kind = movie ? Film : Tv;
  const kind = movie ? t("Película", "Movie", "Filme") : t("Serie", "Series", "Série");
  const caption = item.episode
    ? `${t("T", "S", "T")}${item.episode.season} · E${item.episode.number}`
    : [kind, item.year].filter(Boolean).join(" · ");
  const rating =
    item.rating && item.rating > 0
      ? item.rating.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      : null;
  const progress = typeof item.progress === "number" ? Math.min(1, Math.max(0, item.progress)) : 0;
  return (
    <button
      type="button"
      className={`group relative block min-w-0 cursor-pointer overflow-hidden rounded-[.45rem] border border-transparent bg-transparent text-left hover:border-ui-input focus:border-ui-focus ${wide ? "w-[clamp(12rem,19.5vw,21rem)]" : "w-[clamp(8.5rem,13.5vw,14rem)]"}`}
      data-focus={focusId}
      aria-label={`${item.title} ${item.episode ? caption : (item.year ?? kind)}`}
      onClick={open}
    >
      <span className="relative block">
        <Artwork
          image={
            wide
              ? (item.episode?.still ?? item.backdrop ?? item.poster)
              : (item.poster ?? item.backdrop)
          }
          origin={origin}
          className={wide ? "aspect-video" : "aspect-[2/3]"}
        />
        {rating ? (
          <span
            className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 rounded-full border border-ui-line bg-ui-background px-1.5 py-0.5 text-xs font-semibold text-ui-ink tabular-nums"
            aria-hidden="true"
          >
            <Star size={12} className="shrink-0" /> {rating}
          </span>
        ) : null}
      </span>
      <span
        className={`grid gap-1.5 px-[.7rem] py-[.65rem] ${wide ? "tv-tile-scrim absolute inset-x-0 bottom-0 pt-[2rem]" : "bg-ui-background group-focus:tv-surface-selected"}`}
      >
        <strong
          className={`line-clamp-2 text-[.85rem] leading-[1.2] font-semibold wrap-anywhere ${wide ? "" : "min-h-[2.4em]"}`}
        >
          {item.title}
        </strong>
        <small className="flex min-w-0 items-center gap-1 text-[.64rem] text-ui-accent tabular-nums">
          <Kind size={14} className="shrink-0" aria-hidden="true" />
          <span className="truncate">{caption}</span>
        </small>
      </span>
      {progress > 0 && (
        <span className="absolute inset-x-0 bottom-0 h-[.15rem] bg-ui-line" aria-hidden="true">
          <span className="block h-full bg-ui-accent" style={{ width: `${progress * 100}%` }} />
        </span>
      )}
    </button>
  );
}
