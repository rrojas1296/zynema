import { useEffect, useEffectEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { FormField } from "@/components/shared/form-field";
import { Feedback } from "@/components/shared/feedback";
import { SelectField, EMPTY_SELECT_VALUE } from "@/components/shared/select-field";
import { SelectItem } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useFetchAdminMediaDetails } from "@/features/admin/hooks/use-admin-data";
import { useMetadataLocale } from "@/features/catalog/hooks/use-metadata-locale";
import { fetchTmdbSeasonService } from "@/features/imports/services/import-services";
import { useDebounce } from "@/hooks/use-debounce";

export function EpisodeMetadataFields({
  id,
  tmdbId,
  mediaId = "",
  season,
  episode,
  disabled = false,
  change,
  onValidityChange,
}: {
  id: string;
  tmdbId?: number;
  mediaId?: string;
  season?: number;
  episode?: number;
  disabled?: boolean;
  change: (value: { season?: number; episode?: number }) => void;
  onValidityChange: (valid: boolean) => void;
}) {
  const { t } = useTranslation();
  const locale = useMetadataLocale();
  const media = useFetchAdminMediaDetails(mediaId);
  const seriesId = mediaId ? media.data?.data.tmdbId : tmdbId;
  const debouncedSeason = useDebounce(season);
  const validSeason =
    season !== undefined && Number.isInteger(season) && season >= 0 && season <= 999;
  const ready = Boolean(seriesId) && validSeason && season === debouncedSeason;
  const query = useQuery({
    queryKey: ["tmdb", "season", seriesId, season],
    queryFn: ({ signal }) => fetchTmdbSeasonService(seriesId!, season!, signal),
    enabled: ready,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const episodes = ready ? query.data?.data.episodes : undefined;
  const selected = episodes?.find((item) => item.number === episode);
  const translation = (item: NonNullable<typeof episodes>[number]) =>
    item.translations.find((entry) => entry.locale === locale) ??
    item.translations.find((entry) => entry.locale === "en") ??
    item.translations[0];
  const details = selected ? translation(selected) : undefined;
  // Notify the parent only when remote validation changes, not on callback identity changes.
  const valid = !episodes || Boolean(selected);
  const notifyValidity = useEffectEvent(onValidityChange);
  useEffect(() => notifyValidity(valid), [valid]);

  return (
    <div className="min-w-0 space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
        {(["season", "episode"] as const).map((name) => (
          <FormField key={name} id={`${id}-${name}`} label={t(`imports.${name}`)}>
            <Input
              id={`${id}-${name}`}
              type="number"
              required
              min={name === "season" ? 0 : 1}
              max={name === "season" ? 999 : 9999}
              value={(name === "season" ? season : episode) ?? ""}
              disabled={disabled}
              onChange={(event) =>
                change({
                  season,
                  episode,
                  [name]: event.target.value === "" ? undefined : Number(event.target.value),
                })
              }
            />
          </FormField>
        ))}
      </div>
      {mediaId && media.isError ? <Feedback error={media.error} /> : null}
      {!seriesId ? (
        <p className="text-sm text-muted-foreground">{t("episodeMetadata.seriesHelp")}</p>
      ) : !validSeason ? (
        <p className="text-sm text-muted-foreground">{t("episodeMetadata.seasonHelp")}</p>
      ) : query.isError && ready ? (
        <div className="space-y-2">
          <Feedback error={query.error} />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || query.isFetching}
            onClick={() => void query.refetch()}
          >
            {t("common.retry")}
          </Button>
        </div>
      ) : !episodes ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("common.loading")}
        </p>
      ) : episodes.length === 0 ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("episodeMetadata.empty")}
        </p>
      ) : (
        <>
          <FormField id={`${id}-tmdb-episode`} label={t("episodeMetadata.choose")}>
            <SelectField
              id={`${id}-tmdb-episode`}
              disabled={disabled}
              value={selected ? String(selected.number) : ""}
              onValueChange={(value) =>
                change({ season, episode: value ? Number(value) : undefined })
              }
            >
              <SelectItem value={EMPTY_SELECT_VALUE}>{t("episodeMetadata.placeholder")}</SelectItem>
              {episodes.map((item) => (
                <SelectItem key={item.number} value={String(item.number)}>
                  {t("catalog.episode", { number: item.number })} · {translation(item)?.title}
                </SelectItem>
              ))}
            </SelectField>
          </FormField>
          {selected && details ? (
            <div
              role="status"
              className="surface-panel flex flex-col gap-3 rounded-lg bg-card p-4 sm:flex-row"
            >
              {selected.still ? (
                <img
                  src={selected.still}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="aspect-video w-full rounded-md object-cover sm:w-40 sm:self-start"
                />
              ) : null}
              <div className="min-w-0 space-y-2">
                <p className="break-words text-sm font-medium">{details.title}</p>
                {details.overview ? (
                  <p className="text-sm text-muted-foreground">{details.overview}</p>
                ) : null}
                <p className="text-xs text-muted-foreground">{t("episodeMetadata.applied")}</p>
              </div>
            </div>
          ) : episode !== undefined ? (
            <p role="status" className="text-sm text-warning">
              {t("episodeMetadata.notFound")}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
