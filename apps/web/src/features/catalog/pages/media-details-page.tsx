import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { z } from "zod";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { CatalogImage } from "@/features/catalog/components/catalog-image";
import { EpisodeList } from "@/features/catalog/components/episode-list";
import { MediaActions } from "@/features/catalog/components/media-actions";
import { MediaHero } from "@/features/catalog/components/media-hero";
import { MediaShelf } from "@/features/catalog/components/media-shelf";
import { useFetchMedia } from "@/features/catalog/hooks/use-catalog";
import { useMetadataLocale } from "@/features/catalog/hooks/use-metadata-locale";
import type { MediaType } from "@/features/catalog/types/catalog.types";
import { useAuthStore } from "@/stores/auth-store";

const metadata = z.object({
  cast: z
    .array(
      z.object({
        id: z.number(),
        name: z.string(),
        character: z.string(),
        photo: z.string().nullable().optional(),
      }),
    )
    .optional()
    .catch([]),
  crew: z
    .array(z.object({ id: z.number(), name: z.string(), job: z.string() }))
    .optional()
    .catch([]),
  creators: z
    .array(z.object({ id: z.number(), name: z.string() }))
    .optional()
    .catch([]),
  studios: z.array(z.string()).optional().catch([]),
  countries: z.array(z.string()).optional().catch([]),
});

export function MediaDetailsPage({ type }: { type: MediaType }) {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const profileId = useAuthStore((state) => state.profileId) ?? "";
  const result = useFetchMedia(type, id, useMetadataLocale(), profileId);
  const detail = result.data?.data;
  if (!detail)
    return (
      <div className="mx-auto max-w-[100rem] px-5 pt-40 pb-12 sm:px-9 lg:px-14 lg:pt-28">
        <Feedback error={result.error} />
        {result.isError ? (
          <Button variant="outline" className="mt-4" onClick={() => void result.refetch()}>
            {t("common.retry")}
          </Button>
        ) : null}
        {result.isPending ? (
          <div
            role="status"
            className="min-h-[32rem] animate-pulse space-y-5 pt-48 motion-reduce:animate-none"
          >
            <span className="sr-only">{t("common.loading")}</span>
            <div className="h-12 w-2/3 max-w-lg rounded bg-secondary" />
            <div className="h-24 max-w-xl rounded bg-secondary" />
          </div>
        ) : null}
      </div>
    );
  const parsed = metadata.safeParse(detail.metadata);
  const cast = parsed.success ? (parsed.data.cast ?? []) : [];
  const crew = parsed.success ? (parsed.data.crew ?? []) : [];
  const credits = parsed.success
    ? [
        {
          key: "creators",
          label: t("catalog.creators"),
          names: parsed.data.creators?.map((person) => person.name) ?? [],
        },
        { key: "studios", label: t("catalog.studios"), names: parsed.data.studios ?? [] },
        { key: "countries", label: t("catalog.countries"), names: parsed.data.countries ?? [] },
      ].filter((group) => group.names.length > 0)
    : [];

  return (
    <>
      <MediaHero media={detail} genres={detail.genres} showOriginalTitle>
        <MediaActions key={`${profileId}-${detail.id}`} detail={detail} />
      </MediaHero>
      <div className="mx-auto max-w-[100rem] space-y-10 px-5 pb-12 sm:space-y-14 sm:px-9 lg:px-14">
        {result.isError ? (
          <div className="space-y-3">
            <Feedback error={result.error} />
            <Button variant="outline" onClick={() => void result.refetch()}>
              {t("common.retry")}
            </Button>
          </div>
        ) : null}
        <section
          aria-labelledby="media-overview"
          className="flex items-start gap-6 border-b border-border/60 pt-2 pb-8 sm:gap-8"
        >
          <CatalogImage
            src={detail.poster}
            className="hidden aspect-[2/3] w-32 shrink-0 rounded-xl sm:grid lg:w-40"
          />
          <div className="min-w-0 max-w-3xl space-y-3">
            <h2 id="media-overview" className="text-xl font-semibold tracking-tight sm:text-2xl">
              {t("catalog.overview")}
            </h2>
            <p className="max-w-[70ch] text-sm leading-7 text-muted-foreground sm:text-base">
              {detail.overview || t("catalog.noOverview")}
            </p>
            {crew.length || credits.length ? (
              <dl className="flex flex-wrap gap-x-8 gap-y-3 pt-2 text-sm">
                {crew.map((person, index) => (
                  <div key={`${person.id}-${person.name}-${person.job}-${index}`}>
                    <dt className="text-muted-foreground">{person.job}</dt>
                    <dd className="mt-1 font-medium">{person.name}</dd>
                  </div>
                ))}
                {credits.map((group) => (
                  <div key={group.key}>
                    <dt className="text-muted-foreground">{group.label}</dt>
                    <dd className="mt-1 font-medium">{group.names.join(", ")}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
        </section>
        {type === "SERIES" ? (
          <EpisodeList
            key={detail.id}
            seriesId={id}
            seasons={detail.seasons}
            progress={detail.progress}
          />
        ) : null}
        {cast.length ? (
          <section aria-labelledby="media-cast" className="min-w-0">
            <h2 id="media-cast" className="mb-5 text-xl font-semibold tracking-tight sm:text-2xl">
              {t("catalog.cast")}
            </h2>
            <ul className="flex gap-4 overflow-x-auto pb-4 [scrollbar-width:thin] sm:gap-5">
              {cast.map((person, index) => (
                <li
                  key={`${person.id}-${person.name}-${person.character}-${index}`}
                  className="w-28 shrink-0 sm:w-32"
                >
                  <CatalogImage
                    src={person.photo ?? null}
                    className="aspect-[2/3] w-full rounded-xl"
                  />
                  <p className="mt-3 text-sm font-medium break-words">{person.name}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {person.character}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {detail.related.length ? (
          <MediaShelf title={t("catalog.related")} items={detail.related} variant="poster" />
        ) : null}
        <p className="border-t border-border/60 pt-6 text-xs leading-relaxed text-muted-foreground">
          {t("catalog.attribution")}
        </p>
      </div>
    </>
  );
}
