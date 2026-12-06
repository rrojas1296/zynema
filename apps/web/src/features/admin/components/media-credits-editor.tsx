import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/shared/select-field";
import { SelectItem } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/shared/form-field";
import { Feedback } from "@/components/shared/feedback";
import { updateMediaCreditsService } from "@/features/admin/services/admin-services";
import type { CreditPerson, Credits } from "@/features/admin/services/admin-services";

import { AdminSection } from "@/features/admin/components/admin-section";

function CreditsFields({ id, locale, credits }: { id: string; locale: string; credits: Credits }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const form = useForm({
    values: {
      cast: (credits.cast ?? []).map((p) => `${p.name} | ${p.character ?? ""}`).join("\n"),
      crew: (credits.crew ?? []).map((p) => `${p.name} | ${p.job ?? ""}`).join("\n"),
      creators: (credits.creators ?? []).map((p) => p.name).join("\n"),
    },
    resetOptions: { keepDirtyValues: true },
  });
  const dirty = Object.keys(form.formState.dirtyFields).length > 0;
  const update = useMutation({
    mutationFn: updateMediaCreditsService,
    onSuccess: async () => {
      await Promise.all(
        ["admin", "media", "catalog", "home", "favorites"].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
  });
  function parseLines(
    value: string,
    existing: CreditPerson[] = [],
    field?: "character" | "job",
  ): CreditPerson[] {
    return value
      .split("\n")
      .filter((line) => line.trim())
      .map((line) => {
        const [name = "", ...role] = line.split("|");
        const old = existing.find((p) => p.name === name.trim());
        return {
          ...(old ?? { id: 0 }),
          name: name.trim(),
          ...(field ? { [field]: role.join("|").trim() } : {}),
        };
      });
  }
  return (
    <form
      className="grid gap-4"
      aria-busy={update.isPending}
      onSubmit={form.handleSubmit((values) => {
        if (update.isPending) return;
        update.mutate(
          {
            id,
            locale,
            cast: parseLines(values.cast, credits.cast, "character"),
            crew: parseLines(values.crew, credits.crew, "job"),
            creators: parseLines(values.creators, credits.creators),
          },
          { onSuccess: () => form.reset(values) },
        );
      })}
    >
      <p className="text-sm text-muted-foreground">{t("admin.creditsHelp")}</p>
      <Feedback error={update.error} />
      {dirty ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("accountUi.pendingChanges")}
        </p>
      ) : null}
      {update.isSuccess ? (
        <p role="status" className="text-sm text-success">
          {t("account.saved")}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="credits-cast" label={t("catalog.cast")}>
          <Textarea
            id="credits-cast"
            rows={4}
            disabled={update.isPending}
            {...form.register("cast", { onChange: () => update.reset() })}
          />
        </FormField>
        <FormField id="credits-crew" label={t("admin.crew")}>
          <Textarea
            id="credits-crew"
            rows={4}
            disabled={update.isPending}
            {...form.register("crew", { onChange: () => update.reset() })}
          />
        </FormField>
      </div>
      <FormField id="credits-creators" label={t("admin.creators")}>
        <Textarea
          id="credits-creators"
          rows={3}
          disabled={update.isPending}
          {...form.register("creators", { onChange: () => update.reset() })}
        />
      </FormField>
      <Button className="justify-self-start" type="submit" disabled={update.isPending}>
        {update.isPending
          ? t("adminUi.mediaSaving", { defaultValue: "Saving…" })
          : t("adminUi.mediaSaveCredits", { defaultValue: "Save credits" })}
      </Button>
    </form>
  );
}
export function MediaCreditsEditor({
  id,
  translations,
}: {
  id: string;
  translations: { locale: string; metadata: Credits | null }[];
}) {
  const { t } = useTranslation();
  const [locale, setLocale] = useState(translations[0]?.locale ?? "es");
  return (
    <AdminSection
      title={t("admin.credits")}
      description={t("adminUi.mediaCreditsDescription", {
        defaultValue: "Edit credits for each metadata language. Save each language separately.",
      })}
    >
      {translations.length ? (
        <>
          <FormField id="credits-locale" label={t("account.metadataLocale")}>
            <SelectField
              className="w-full sm:max-w-60"
              id="credits-locale"
              value={locale}
              onValueChange={setLocale}
            >
              {translations.map((item) => (
                <SelectItem key={item.locale} value={item.locale}>
                  {item.locale.toUpperCase()}
                </SelectItem>
              ))}
            </SelectField>
          </FormField>
          <CreditsFields
            key={`${id}-${locale}`}
            id={id}
            locale={locale}
            credits={translations.find((item) => item.locale === locale)?.metadata ?? {}}
          />
        </>
      ) : (
        <p role="status" className="text-sm text-muted-foreground">
          {t("adminUi.mediaNoCreditLanguages", {
            defaultValue: "No metadata languages are available for credits yet.",
          })}
        </p>
      )}
    </AdminSection>
  );
}
