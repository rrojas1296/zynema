import { useId, useState } from "react";
import { Button } from "@/shared/components/button";
import { useAbortableForm } from "@/shared/hooks/use-abortable-form";
import { useCopy } from "../hooks/use-locales";
import { localeOptions, type AccountPreferences, type Locale } from "../types/preferences";
import { SettingsChoice } from "./settings-choice";

const languageLabels: Record<Locale, string> = { es: "Español", en: "English", pt: "Português" };
const subtitleOptions = ["off", ...localeOptions] as const;

export function AccountPreferencesForm({
  initial,
  save,
}: {
  initial: AccountPreferences;
  save: (value: AccountPreferences, signal: AbortSignal) => Promise<AccountPreferences>;
}) {
  const t = useCopy();
  const id = useId();
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(false);
  const languageLabel = (value: Locale) => languageLabels[value];
  const { run, busy, error } = useAbortableForm(async (_, signal) => {
    setSaved(false);
    try {
      await save(draft, signal);
      if (!signal.aborted) setSaved(true);
    } catch {
      throw t(
        "No se pudieron guardar las preferencias.",
        "Could not save preferences.",
        "Não foi possível salvar as preferências.",
      );
    }
  });
  function change<K extends Exclude<keyof AccountPreferences, "quality">>(
    key: K,
    value: AccountPreferences[K],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  return (
    <form onSubmit={run} className="@container/preferences mt-7 grid gap-7" aria-busy={busy}>
      <section
        className="grid gap-5 border-t border-ui-line pt-5"
        aria-labelledby={`${id}-languages`}
      >
        <h3
          id={`${id}-languages`}
          className="text-xs font-semibold tracking-widest text-ui-accent uppercase"
        >
          {t("Idiomas y pistas", "Languages and tracks", "Idiomas e faixas")}
        </h3>
        <SettingsChoice
          label={t("Idioma de la interfaz", "Interface language", "Idioma da interface")}
          focusKey="locale"
          value={draft.locale}
          options={localeOptions}
          display={languageLabel}
          onChange={(value) => change("locale", value)}
        />
        <SettingsChoice
          label={t("Idioma de los metadatos", "Metadata language", "Idioma dos metadados")}
          focusKey="metadata"
          value={draft.metadataLocale}
          options={localeOptions}
          display={languageLabel}
          onChange={(value) => change("metadataLocale", value)}
        />
        <SettingsChoice
          label={t("Audio preferido", "Preferred audio", "Áudio preferido")}
          focusKey="audio"
          value={draft.audio}
          options={localeOptions}
          display={languageLabel}
          onChange={(value) => change("audio", value)}
        />
        <SettingsChoice
          label={t("Subtítulos preferidos", "Preferred subtitles", "Legendas preferidas")}
          focusKey="subtitles"
          value={draft.subtitles}
          options={subtitleOptions}
          display={(value) =>
            value === "off" ? t("Desactivados", "Off", "Desativadas") : languageLabel(value)
          }
          onChange={(value) => change("subtitles", value)}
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
        <label className="relative flex min-h-14 cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-brand border border-ui-line bg-ui-control px-4 py-3.5 hover:border-ui-accent focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-focus">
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
            onChange={(event) => change("autoplay", event.target.checked)}
          />
          <span
            aria-hidden="true"
            className="rounded-full bg-ui-line px-3 py-1.5 text-xs font-semibold peer-checked:bg-ui-selected peer-checked:text-ui-accent"
          >
            {draft.autoplay
              ? t("Activado", "On", "Ativado")
              : t("Desactivado", "Off", "Desativado")}
          </span>
        </label>
      </section>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-ui-line pt-5">
        <Button className="min-h-12" type="submit" data-focus="settings-save" aria-disabled={busy}>
          {busy ? t("Guardando…", "Saving…", "Salvando…") : t("Guardar", "Save", "Salvar")}
        </Button>
        <p role="status" className="text-sm text-ui-muted">
          {error ||
            (saved
              ? t("Preferencias guardadas.", "Preferences saved.", "Preferências salvas.")
              : "")}
        </p>
      </div>
    </form>
  );
}
