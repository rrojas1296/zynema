import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Info, LoaderCircle, RotateCcw, Save } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { AccountUnsavedChangesDialog } from "@/features/account/components/account-unsaved-changes-dialog";
import { useFetchPreferences, useUpdatePreferences } from "@/features/account/hooks/use-account";

const locale = z.enum(["es", "en", "pt"]);
const schema = z.object({ locale, metadataLocale: locale });
type LanguagePreferences = z.infer<typeof schema>;
const defaultValues: LanguagePreferences = { locale: "es", metadataLocale: "es" };
const languageFields = [
  ["locale", "accountUi.interfaceLanguageHint"],
  ["metadataLocale", "accountUi.catalogLanguageHint"],
] as const;
const languages = [
  ["es", "Español"],
  ["en", "English"],
  ["pt", "Português"],
] as const;

export function PreferencesPage() {
  const { t } = useTranslation();
  const preferences = useFetchPreferences();
  const update = useUpdatePreferences();
  const current = preferences.data?.data;
  const saved: LanguagePreferences = current
    ? { locale: current.locale, metadataLocale: current.metadataLocale }
    : defaultValues;
  const form = useForm<LanguagePreferences>({
    resolver: zodResolver(schema),
    defaultValues,
    values: saved,
    resetOptions: { keepDirtyValues: true },
  });
  const draft = useWatch({ control: form.control });
  const busy = preferences.isPending || update.isPending || form.formState.isSubmitting;
  const dirty = Boolean(current) && languageFields.some(([name]) => draft[name] !== saved[name]);
  const disabled = busy || preferences.isError;
  const success = update.isSuccess && !dirty;

  return (
    <section aria-labelledby="preferences-title" className="max-w-3xl space-y-6">
      <AccountUnsavedChangesDialog when={dirty} />
      <header>
        <h2 id="preferences-title" className="text-xl font-semibold tracking-tight">
          {t("account.preferences")}
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {t("accountUi.preferencesHint")}
        </p>
      </header>
      <Feedback error={preferences.error ?? update.error} />
      {preferences.isError ? (
        <Button type="button" variant="outline" onClick={() => void preferences.refetch()}>
          {t("common.retry")}
        </Button>
      ) : null}
      {preferences.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("common.loading")}
        </p>
      ) : null}
      <form
        aria-labelledby="preferences-title"
        aria-busy={busy}
        className="space-y-6 rounded-xl border border-border p-4 sm:p-6"
        onSubmit={form.handleSubmit(async (values) => {
          if (!dirty || !current || disabled) return;
          // The shared endpoint still accepts the full record for other clients.
          const result = await update.mutateAsync({ ...current, ...values }).catch(() => null);
          if (result)
            form.reset({ locale: result.data.locale, metadataLocale: result.data.metadataLocale });
        })}
      >
        {languageFields.map(([name, hint]) => (
          <fieldset
            key={name}
            disabled={disabled}
            aria-describedby={`${name}-description`}
            className="min-w-0 space-y-2"
          >
            <legend className="text-sm font-semibold">{t(`account.${name}`)}</legend>
            <p id={`${name}-description`} className="text-sm leading-6 text-muted-foreground">
              {t(hint)}
            </p>
            <div className="flex flex-wrap gap-2">
              {languages.map(([value, label]) => (
                <label key={value} className="relative inline-flex cursor-pointer">
                  <input
                    type="radio"
                    value={value}
                    className="peer sr-only"
                    {...form.register(name)}
                  />
                  <span
                    lang={value}
                    className="inline-flex min-h-12 items-center gap-2 rounded-md border border-border px-3 text-sm text-muted-foreground peer-checked:border-emphasis peer-checked:surface-selected peer-checked:font-semibold peer-checked:text-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-disabled:cursor-not-allowed peer-disabled:opacity-60"
                  >
                    {label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p
            role="status"
            className={
              success
                ? "flex items-center gap-2 text-sm text-success"
                : "text-sm text-muted-foreground"
            }
          >
            {success ? <Check className="size-4" aria-hidden="true" /> : null}
            {t(
              dirty
                ? "accountUi.pendingChanges"
                : success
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
                form.reset(saved);
                update.reset();
              }}
            >
              <RotateCcw aria-hidden="true" />
              {t("accountUi.discard")}
            </Button>
            <Button type="submit" disabled={disabled || !dirty}>
              {update.isPending ? (
                <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" />
              ) : (
                <Save aria-hidden="true" />
              )}
              {t(update.isPending ? "accountUi.saving" : "common.save")}
            </Button>
          </div>
        </div>
      </form>
      <div className="surface-panel flex items-start gap-3 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p className="leading-6">{t("accountUi.automaticPlaybackHint")}</p>
      </div>
    </section>
  );
}
