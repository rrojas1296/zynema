import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAddEpisode, useCreateDraft } from "@/features/admin/hooks/use-operations";
import type { MediaType } from "@/features/catalog/types/catalog.types";

import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";

interface DraftFields {
  title: string;
  overview: string;
  year: string;
  season: number;
  episode: number;
}

export function AdminDraftPage({ type }: { type: MediaType }) {
  const { id } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const form = useForm<DraftFields>({
    defaultValues: { title: "", overview: "", year: "", season: 1, episode: 1 },
  });
  const create = useCreateDraft();
  const add = useAddEpisode();
  const base = "/admin/media";
  return (
    <section className="min-w-0 max-w-3xl space-y-6">
      <Button asChild variant="link" className="px-0">
        <Link to={id ? `${base}/${id}` : base}>{t("common.back")}</Link>
      </Button>
      <AdminPageHeader
        title={t(id ? "uploads.newEpisode" : "uploads.new")}
        description={
          id
            ? t("adminUi.mediaEpisodeDraftHelp", {
                defaultValue: "Add an episode, then continue to upload its source file.",
              })
            : t("adminUi.mediaDraftHelp", {
                defaultValue:
                  "Create a catalog draft, then continue to add episodes or upload a source file.",
              })
        }
      />
      <Feedback error={create.error ?? add.error} />
      <form
        className="space-y-6"
        aria-busy={form.formState.isSubmitting}
        onSubmit={form.handleSubmit(async ({ title, overview, year, season, episode }) => {
          if (id) {
            const result = await add.mutateAsync({ id, title, season, episode }).catch(() => null);
            if (result)
              await navigate(
                `${base}/upload?media=${id}&type=SERIES&season=${season}&episode=${episode}`,
              );
          } else {
            const result = await create
              .mutateAsync({ type, title, overview, year: year ? Number(year) : undefined })
              .catch(() => null);
            if (result)
              await navigate(
                type === "SERIES"
                  ? `${base}/${result.data.id}/episodes/new`
                  : `${base}/upload?media=${result.data.id}&type=${type}`,
              );
          }
        })}
      >
        <AdminSection title={t("adminUi.mediaIdentity", { defaultValue: "Catalog details" })}>
          <FormField id="draft-title" label={t("catalog.title")}>
            <Input id="draft-title" maxLength={300} required {...form.register("title")} />
          </FormField>
          {id ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="draft-season" label={t("imports.season")}>
                <Input
                  id="draft-season"
                  type="number"
                  min={0}
                  max={999}
                  required
                  {...form.register("season", { valueAsNumber: true })}
                />
              </FormField>
              <FormField id="draft-episode" label={t("imports.episode")}>
                <Input
                  id="draft-episode"
                  type="number"
                  min={1}
                  max={9999}
                  required
                  {...form.register("episode", { valueAsNumber: true })}
                />
              </FormField>
            </div>
          ) : (
            <>
              <FormField id="draft-overview" label={t("catalog.overview")}>
                <Textarea id="draft-overview" maxLength={10_000} {...form.register("overview")} />
              </FormField>
              <FormField id="draft-year" label={t("catalog.year")}>
                <Input
                  id="draft-year"
                  type="number"
                  min={1870}
                  max={2200}
                  {...form.register("year")}
                />
              </FormField>
            </>
          )}
        </AdminSection>
        <div className="flex flex-wrap gap-2 border-t pt-4">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting
              ? t("adminUi.mediaCreating", { defaultValue: "Creating…" })
              : t("adminUi.mediaCreateContinue", { defaultValue: "Create and continue" })}
          </Button>
          <Button asChild variant="outline">
            <Link to={id ? `${base}/${id}` : base}>{t("common.cancel")}</Link>
          </Button>
        </div>
      </form>
    </section>
  );
}
