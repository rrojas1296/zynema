import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { Check, LoaderCircle, RotateCcw, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { SelectItem } from "@/components/ui/select";
import { ControlledSelect } from "@/components/shared/controlled-select";
import { Switch } from "@/components/ui/switch";
import { useFetchPreferences, useUpdatePreferences } from "@/features/account/hooks/use-account";
import type { Preferences } from "@/features/account/services/account-services";
import { AccountUnsavedChangesDialog } from "@/features/account/components/account-unsaved-changes-dialog";

const locale = z.enum(["es", "en", "pt"]);
const schema = z.object({
  locale,
  metadataLocale: locale,
  audio: locale,
  subtitles: z.enum(["es", "en", "pt", "off"]),
  quality: z.enum(["auto", "720", "1080", "2160"]),
  autoplay: z.boolean(),
});
const defaults: Preferences = {
  locale: "es",
  metadataLocale: "es",
  audio: "es",
  subtitles: "es",
  quality: "auto",
  autoplay: true,
};
const languages = [
  ["es", "Español"],
  ["en", "English"],
  ["pt", "Português"],
] as const;

export function PreferencesPage() {
  const { t } = useTranslation();
  const preferences = useFetchPreferences();
  const update = useUpdatePreferences();
  const form = useForm<Preferences>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
    values: preferences.data?.data ?? defaults,
    resetOptions: { keepDirtyValues: true },
  });
  const busy = preferences.isPending || update.isPending || form.formState.isSubmitting;
  const dirty = Object.keys(form.formState.dirtyFields).length > 0;
  return (
    <section aria-labelledby="preferences-title">
      <AccountUnsavedChangesDialog when={dirty} />
      <h2 id="preferences-title" className="text-xl font-semibold tracking-tight">
        {t("account.preferences")}
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {t("accountUi.preferencesHint")}
      </p>
      <div className="mt-5">
        <Feedback error={preferences.error ?? update.error} />
      </div>
      {preferences.isError ? (
        <Button
          type="button"
          variant="outline"
          className="mb-5"
          onClick={() => void preferences.refetch()}
        >
          {t("common.retry")}
        </Button>
      ) : null}
      {preferences.isPending ? (
        <p role="status" className="mb-5 text-sm text-muted-foreground">
          {t("common.loading")}
        </p>
      ) : null}
      <form
        className="grid gap-7"
        aria-busy={busy}
        onSubmit={form.handleSubmit(async (values) => {
          if (!dirty || preferences.isError || update.isPending) return;
          const result = await update.mutateAsync(values).catch(() => null);
          if (result) form.reset(result.data);
        })}
      >
        <fieldset disabled={busy || preferences.isError} className="grid min-w-0 gap-7">
          <legend className="sr-only">{t("account.preferences")}</legend>
          {[
            {
              title: "accountUi.languages",
              help: "accountUi.languagesHint",
              fields: ["locale", "metadataLocale"] as const,
            },
            {
              title: "accountUi.playback",
              help: "accountUi.playbackHint",
              fields: ["audio", "subtitles"] as const,
            },
          ].map(({ title, help, fields }) => (
            <section key={title} className="border-t border-border pt-6">
              <h3 className="text-base font-medium">{t(title)}</h3>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{t(help)}</p>
              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                {fields.map((name) => (
                  <FormField
                    key={name}
                    id={name}
                    label={t(`account.${name}`)}
                    error={form.formState.errors[name] ? t("errors.VALIDATION_FAILED") : undefined}
                  >
                    <ControlledSelect
                      id={name}
                      control={form.control}
                      name={name}
                      disabled={busy || preferences.isError}
                    >
                      {languages.map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                      {name === "subtitles" ? (
                        <SelectItem value="off">{t("account.off")}</SelectItem>
                      ) : null}
                    </ControlledSelect>
                  </FormField>
                ))}
              </div>
            </section>
          ))}
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField id="quality" label={t("player.quality")}>
              <ControlledSelect
                id="quality"
                control={form.control}
                name="quality"
                disabled={busy || preferences.isError}
              >
                <SelectItem value="auto">{t("account.auto")}</SelectItem>
                {[720, 1080, 2160].map((height) => (
                  <SelectItem key={height} value={String(height)}>
                    {height}p
                  </SelectItem>
                ))}
              </ControlledSelect>
            </FormField>
          </div>
          <div className="flex items-start justify-between gap-5 rounded-lg bg-secondary p-4">
            <div>
              <label htmlFor="account-autoplay" className="text-sm font-medium">
                {t("account.autoplay")}
              </label>
              <p
                id="account-autoplay-hint"
                className="mt-1 text-sm leading-6 text-muted-foreground"
              >
                {t("accountUi.autoplayHint")}
              </p>
            </div>
            <Controller
              control={form.control}
              name="autoplay"
              render={({ field }) => (
                <Switch
                  id="account-autoplay"
                  ref={field.ref}
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={busy || preferences.isError}
                  aria-describedby="account-autoplay-hint"
                  className="mt-0.5"
                />
              )}
            />
          </div>
        </fieldset>
        <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background py-4">
          <p
            role="status"
            className={
              update.isSuccess && !dirty
                ? "flex items-center gap-2 text-sm text-success"
                : "text-sm text-muted-foreground"
            }
          >
            {update.isSuccess && !dirty ? <Check className="size-4" aria-hidden="true" /> : null}
            {t(
              dirty
                ? "accountUi.pendingChanges"
                : update.isSuccess
                  ? "account.saved"
                  : "accountUi.noChanges",
            )}
          </p>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={!dirty || busy}
              onClick={() => {
                form.reset(preferences.data?.data ?? defaults);
                update.reset();
              }}
            >
              <RotateCcw aria-hidden="true" />
              {t("accountUi.discard")}
            </Button>
            <Button type="submit" disabled={busy || preferences.isError || !dirty}>
              {busy ? (
                <LoaderCircle
                  className="animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : (
                <Save aria-hidden="true" />
              )}
              {t(update.isPending ? "accountUi.saving" : "common.save")}
            </Button>
          </div>
        </div>
      </form>
    </section>
  );
}
