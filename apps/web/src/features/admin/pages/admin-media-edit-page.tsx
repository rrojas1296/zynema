import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ControlledCheckbox } from "@/components/shared/controlled-checkbox";
import { Link, useNavigate, useParams } from "react-router";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useFetchAdminMediaDetails, useUpdateMedia } from "@/features/admin/hooks/use-admin-data";
import { useRefreshMediaMetadata } from "@/features/admin/hooks/use-operations";
import { MediaCreditsEditor } from "@/features/admin/components/media-credits-editor";
import { MediaGenreEditor } from "@/features/admin/components/media-genre-editor";

import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";

interface Fields {
  originalTitle: string;
  year: string;
  enabled: boolean;
  featured: boolean;
  poster: string;
  backdrop: string;
}

export function AdminMediaEditPage() {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const record = useFetchAdminMediaDetails(id);
  const update = useUpdateMedia();
  const tmdb = useRefreshMediaMetadata(id);
  const data = record.data?.data;
  const base = `/admin/media/${id}`;
  const form = useForm<Fields>({
    values: {
      originalTitle: data?.originalTitle ?? "",
      year: data?.year?.toString() ?? "",
      enabled: data?.enabled ?? false,
      featured: data?.featured ?? false,
      poster: data?.poster ?? "",
      backdrop: data?.backdrop ?? "",
    },
  });
  return (
    <section className="min-w-0 max-w-4xl space-y-6">
      <Button asChild variant="link" className="px-0">
        <Link to={base}>{t("common.back")}</Link>
      </Button>
      <AdminPageHeader
        title={t("adminUi.mediaEditTitle", { defaultValue: "Edit media" })}
        description={
          data?.originalTitle ??
          t("adminUi.mediaEditDescription", {
            defaultValue: "Update catalog details, artwork, genres and credits.",
          })
        }
        actions={
          data?.tmdbId ? (
            <Button
              type="button"
              variant="outline"
              disabled={tmdb.isPending}
              onClick={() => tmdb.mutate(id)}
            >
              {tmdb.isPending
                ? t("adminUi.mediaRefreshing", { defaultValue: "Refreshing metadata…" })
                : `${t("storage.refresh")} TMDB`}
            </Button>
          ) : undefined
        }
      />
      <AdminQueryState query={record} empty={!data} />
      <Feedback error={update.error ?? tmdb.error} />
      {tmdb.isSuccess ? (
        <p role="status" className="text-sm text-success">
          {t("account.saved")}
        </p>
      ) : null}
      {data ? (
        <form
          className="space-y-6"
          aria-busy={update.isPending}
          onSubmit={form.handleSubmit(({ year, poster, backdrop, ...rest }) => {
            update.mutate(
              {
                id,
                input: {
                  ...rest,
                  year: year ? Number(year) : null,
                  poster: poster || null,
                  backdrop: backdrop || null,
                },
              },
              { onSuccess: () => void navigate(base) },
            );
          })}
        >
          <AdminSection title={t("adminUi.mediaIdentity", { defaultValue: "Catalog details" })}>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
              <FormField id="title" label={t("catalog.title")}>
                <Input id="title" required maxLength={300} {...form.register("originalTitle")} />
              </FormField>
              <FormField id="year" label={t("catalog.year")}>
                <Input id="year" type="number" min={1870} max={2200} {...form.register("year")} />
              </FormField>
            </div>
          </AdminSection>
          <AdminSection
            title={t("adminUi.mediaArtwork", { defaultValue: "Artwork" })}
            description={t("adminUi.mediaArtworkHelp", {
              defaultValue: "Use full image URLs for the poster and backdrop.",
            })}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="poster" label={t("catalog.poster")}>
                <Input id="poster" type="url" {...form.register("poster")} />
              </FormField>
              <FormField id="backdrop" label={t("catalog.backdrop")}>
                <Input id="backdrop" type="url" {...form.register("backdrop")} />
              </FormField>
            </div>
          </AdminSection>
          <AdminSection title={t("mediaAdmin.visibility")}>
            <div className="flex flex-wrap gap-x-8 gap-y-4">
              <label className="flex items-center gap-2 text-sm">
                <ControlledCheckbox control={form.control} name="enabled" />
                {t("status.ENABLED")}
              </label>
              <label className="flex items-center gap-2 text-sm">
                <ControlledCheckbox control={form.control} name="featured" />
                {t("home.featured")}
              </label>
            </div>
          </AdminSection>
          <div className="flex flex-wrap gap-2 border-t pt-4">
            <Button type="submit" disabled={update.isPending}>
              {update.isPending
                ? t("adminUi.mediaSaving", { defaultValue: "Saving…" })
                : t("common.save")}
            </Button>
            <Button asChild variant="outline">
              <Link to={base}>{t("common.cancel")}</Link>
            </Button>
          </div>
        </form>
      ) : null}
      {data ? (
        <MediaGenreEditor key={id} id={id} current={data.genres.map(({ genreId }) => genreId)} />
      ) : null}
      {data ? <MediaCreditsEditor id={id} translations={data.translations} /> : null}
    </section>
  );
}
