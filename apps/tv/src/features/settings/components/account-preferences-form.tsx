import { useId, useRef } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { Button } from "@/shared/components/button";
import type { PreferenceSaveStatus } from "../hooks/use-account-preferences";
import { useCopy } from "../hooks/use-locales";
import { localeOptions, type EditablePreferences, type Locale } from "../types/preferences";
import { SettingsChoice } from "./settings-choice";

const languageLabels: Record<Locale, string> = { es: "Español", en: "English", pt: "Português" };

export function AccountPreferencesForm({
  draft,
  status,
  change,
  retry,
}: {
  draft: EditablePreferences;
  status: PreferenceSaveStatus;
  change: (patch: Partial<EditablePreferences>) => void;
  retry: () => void;
}) {
  const t = useCopy();
  const id = useId();
  const controls = useRef<HTMLDivElement>(null);
  const lastControl = useRef<HTMLInputElement>(null);
  const languageLabel = (value: Locale) => languageLabels[value];

  return (
    <div
      ref={controls}
      className="@container/preferences mt-7 grid gap-7"
      onFocus={(event) => {
        if (event.target instanceof HTMLInputElement) lastControl.current = event.target;
      }}
    >
      <section
        className="grid gap-5 border-t border-ui-line pt-5"
        aria-labelledby={`${id}-languages`}
      >
        <h3
          id={`${id}-languages`}
          className="text-xs font-semibold tracking-widest text-ui-accent uppercase"
        >
          {t("Idiomas", "Languages", "Idiomas")}
        </h3>
        <SettingsChoice
          label={t("Idioma de la interfaz", "Interface language", "Idioma da interface")}
          focusKey="locale"
          value={draft.locale}
          options={localeOptions}
          display={languageLabel}
          onChange={(locale) => change({ locale })}
        />
        <SettingsChoice
          label={t("Idioma de los metadatos", "Metadata language", "Idioma dos metadados")}
          focusKey="metadata"
          value={draft.metadataLocale}
          options={localeOptions}
          display={languageLabel}
          onChange={(metadataLocale) => change({ metadataLocale })}
        />
      </section>
      <section
        className="grid gap-5 border-t border-ui-line pt-5"
        aria-labelledby={`${id}-playback`}
      >
        <h3
          id={`${id}-playback`}
          className="text-xs font-semibold tracking-widest text-ui-accent uppercase"
        >
          {t("Reproducción", "Playback", "Reprodução")}
        </h3>
        <label className="relative flex min-h-14 cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-brand border border-ui-line tv-surface-panel px-4 py-3.5 hover:border-ui-accent focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-focus">
          <span className="grid min-w-0 gap-1">
            <span className="text-sm font-semibold" id={id}>
              {t(
                "Siguiente episodio automático",
                "Autoplay next episode",
                "Reproduzir próximo episódio",
              )}
            </span>
            <span className="text-xs text-ui-muted" id={`${id}-help`}>
              {t(
                "Inicia el siguiente episodio tras una cuenta atrás.",
                "Starts the next episode after a countdown.",
                "Inicia o próximo episódio após uma contagem regressiva.",
              )}
            </span>
          </span>
          <input
            type="checkbox"
            className="peer absolute inset-0 size-full cursor-pointer opacity-0"
            data-focus="settings-autoplay"
            aria-labelledby={id}
            aria-describedby={`${id}-help`}
            checked={draft.autoplay}
            onChange={(event) => change({ autoplay: event.target.checked })}
          />
          <span
            aria-hidden="true"
            className="rounded-full bg-ui-line px-3 py-1.5 text-xs font-semibold peer-checked:tv-surface-selected peer-checked:text-ui-accent"
          >
            {draft.autoplay
              ? t("Activado", "On", "Ativado")
              : t("Desactivado", "Off", "Desativado")}
          </span>
        </label>
      </section>
      <div className="-mt-3 flex min-h-6 flex-wrap items-center gap-x-3 gap-y-2">
        <p role="status" className="flex items-center gap-2 text-sm text-ui-muted">
          {status === "saving" ? (
            <>
              <LoaderCircle className="motion-safe:animate-spin" size={16} aria-hidden="true" />
              {t("Guardando cambios…", "Saving changes…", "Salvando alterações…")}
            </>
          ) : status === "saved" ? (
            <>
              <Check size={16} aria-hidden="true" />
              {t("Preferencias guardadas.", "Preferences saved.", "Preferências salvas.")}
            </>
          ) : status === "idle" ? (
            t(
              "Los cambios se guardan automáticamente.",
              "Changes are saved automatically.",
              "As alterações são salvas automaticamente.",
            )
          ) : null}
        </p>
        {status === "error" && (
          <>
            <p role="alert" className="text-sm text-brand-danger">
              {t(
                "No se pudieron guardar las preferencias.",
                "Could not save preferences.",
                "Não foi possível salvar as preferências.",
              )}
            </p>
            <Button
              variant="secondary"
              data-focus="settings-retry-save"
              onClick={() => {
                const fallback = controls.current?.querySelector<HTMLInputElement>("input:checked");
                (lastControl.current ?? fallback)?.focus();
                retry();
              }}
            >
              {t("Reintentar", "Retry", "Tentar novamente")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
