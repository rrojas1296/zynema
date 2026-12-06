import { useForm } from "react-hook-form";
import { LoaderCircle } from "lucide-react";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useCreateGenre,
  useFetchAdminGenre,
  useUpdateGenre,
} from "@/features/admin/hooks/use-operations";
import type { GenreEdit } from "@/features/admin/services/operations-services";

const fields = [
  ["es", "Español"],
  ["en", "English"],
  ["pt", "Português"],
] as const;

export function AdminGenreFormPage() {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const current = useFetchAdminGenre(id);
  const create = useCreateGenre();
  const update = useUpdateGenre();
  const data = current.data?.data;
  const name = (locale: string) =>
    data?.translations.find((translation) => translation.locale === locale)?.name ?? "";
  const form = useForm<GenreEdit>({
    values: { slug: data?.slug ?? "", es: name("es"), en: name("en"), pt: name("pt") },
  });
  return (
    <section className="min-w-0 max-w-3xl space-y-8">
      <Button asChild variant="link" className="px-0">
        <Link to="/admin/genres">{t("common.back")}</Link>
      </Button>
      <AdminPageHeader
        title={
          id
            ? t("adminUi.systemEditGenre", { defaultValue: "Edit genre" })
            : t("operations.addGenre")
        }
        description={t("adminUi.systemGenreFormDescription", {
          defaultValue: "Maintain a consistent genre name in each supported language.",
        })}
      />
      {id ? <AdminQueryState query={current} /> : null}
      <Feedback error={create.error ?? update.error} />
      {!id || (data && !current.isError) ? (
        <form
          className="space-y-8"
          onSubmit={form.handleSubmit(async (input) => {
            const result = await (
              id ? update.mutateAsync({ id, input }) : create.mutateAsync(input)
            ).catch(() => null);
            if (result) await navigate("/admin/genres");
          })}
        >
          <AdminSection
            title={t("adminUi.systemGenreIdentity", { defaultValue: "Genre identifier" })}
            description={t("adminUi.systemGenreSlugHelp", {
              defaultValue:
                "Use lowercase letters, numbers, and hyphens. The identifier cannot be changed after creation.",
            })}
          >
            {!id ? (
              <FormField id="slug" label={t("operations.slug")}>
                <Input
                  id="slug"
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  required
                  {...form.register("slug")}
                />
              </FormField>
            ) : (
              <p className="break-all text-sm text-muted-foreground">{data?.slug}</p>
            )}
          </AdminSection>
          <AdminSection
            title={t("adminUi.systemGenreTranslations", { defaultValue: "Translated names" })}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.map(([locale, label]) => (
                <FormField key={locale} id={locale} label={label}>
                  <Input id={locale} maxLength={100} required {...form.register(locale)} />
                </FormField>
              ))}
            </div>
          </AdminSection>
          <div className="flex flex-wrap gap-2 border-t border-border pt-6">
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? (
                <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
              ) : null}
              {form.formState.isSubmitting ? t("common.loading") : t("common.save")}
            </Button>
            <Button asChild variant="outline">
              <Link to="/admin/genres">{t("common.back")}</Link>
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
