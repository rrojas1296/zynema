import { useState } from "react";
import { X } from "lucide-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/shared/select-field";
import { SelectItem } from "@/components/ui/select";
import type { Episode, Progress, Season } from "@/features/catalog/types/catalog.types";

export function PlayerEpisodePanel({
  seasons,
  current,
  progress,
  onClose,
  onSelect,
}: {
  seasons: Season[];
  current: string;
  progress: Progress[];
  onClose: () => void;
  onSelect: (episode: Episode) => void;
}) {
  const { t } = useTranslation();
  const [id, setId] = useState("");
  const season =
    seasons.find((item) => item.id === id) ??
    seasons.find((item) => item.episodes.some((episode) => episode.id === current)) ??
    seasons[0];
  if (!season) return null;
  return (
    <motion.aside
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-y-0 right-0 z-30 w-full max-w-sm overflow-auto border-l bg-background p-4"
      aria-label={t("catalog.episodes")}
    >
      <header className="mb-4 flex items-center justify-between">
        <h2 className="font-semibold">{t("catalog.episodes")}</h2>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("player.close")}
          onClick={onClose}
        >
          <X aria-hidden="true" />
        </Button>
      </header>
      <SelectField
        aria-label={t("catalog.season", { number: season.number })}
        value={season.id}
        onValueChange={setId}
      >
        {seasons.map((item) => (
          <SelectItem key={item.id} value={item.id}>
            {t("catalog.season", { number: item.number })}
          </SelectItem>
        ))}
      </SelectField>
      <ul className="mt-3 divide-y">
        {season.episodes.map((episode) => {
          const watched = progress.find(({ episodeId }) => episodeId === episode.id);
          return (
            <li key={episode.id} className="flex items-center gap-2 py-2">
              {episode.still ? (
                <img
                  src={episode.still}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="aspect-video w-16 rounded-sm object-cover"
                />
              ) : null}
              <Button
                type="button"
                size="sm"
                variant={episode.id === current ? "default" : "ghost"}
                disabled={episode.id === current}
                className="min-w-0 flex-1 justify-start"
                onClick={() => onSelect(episode)}
              >
                <span className="truncate">
                  {episode.number}. {episode.title}
                </span>
              </Button>
              {watched?.completed ? (
                <span className="text-xs text-success">{t("catalog.watched")}</span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </motion.aside>
  );
}
