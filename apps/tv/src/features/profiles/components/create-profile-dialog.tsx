import { useRef, useEffect, useId, useState, type FormEvent, type RefObject } from "react";
import { ArrowRight } from "lucide-react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Profile } from "@/features/profiles/types/profile";
import { describe } from "@/shared/http/api-error";
import { createProfile } from "@/features/profiles/services/profile-service";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Button } from "@/shared/components/button";

export function CreateProfileDialog({
  modal,
  api,
  choose,
}: {
  modal: RefObject<HTMLDialogElement | null>;
  api: AuthenticatedClient;
  choose: (profile: Profile) => void;
}) {
  const t = useCopy();
  const name = useRef<HTMLInputElement>(null);
  const pending = useRef<AbortController | null>(null);
  const titleId = useId();
  const fieldId = useId();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => () => pending.current?.abort(), []);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const profileName = name.current?.value.trim();
    if (!profileName) {
      setFailure(
        t(
          "Escribe un nombre para el perfil.",
          "Enter a profile name.",
          "Digite um nome para o perfil.",
        ),
      );
      return;
    }
    const abort = new AbortController();
    pending.current = abort;
    setBusy(true);
    setFailure("");
    try {
      const profile = await createProfile(api, profileName, abort.signal);
      if (!abort.signal.aborted) choose(profile);
    } catch (error) {
      if (!abort.signal.aborted)
        setFailure(
          t(describe(error), "Could not create the profile.", "Não foi possível criar o perfil."),
        );
    } finally {
      if (pending.current === abort) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <dialog
      ref={modal}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100%-2rem))] overflow-auto overscroll-contain rounded-[1.1rem] border border-ui-line bg-ui-panel p-[clamp(1rem,3vw,1.75rem)] text-ui-ink shadow-2xl backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-black/75"
      data-remote-scope
      aria-labelledby={titleId}
      onClose={() => {
        pending.current?.abort();
        pending.current = null;
        setBusy(false);
        setFailure("");
        if (name.current) name.current.value = "";
      }}
    >
      <p className="block text-[.61rem] font-bold tracking-[.2em] text-ui-accent uppercase">
        {t("Perfiles", "Profiles", "Perfis")}
      </p>
      <h1
        id={titleId}
        className="mt-1 mb-[.66rem] text-[clamp(1.5rem,2.4vw,2.35rem)] leading-[1.13] font-semibold tracking-[-.048em]"
      >
        {t("Añadir perfil", "Add profile", "Adicionar perfil")}
      </h1>
      <p className="mb-4 text-sm text-ui-muted">
        {t(
          "Tu progreso y favoritos quedarán separados de los demás perfiles.",
          "Your progress and favorites stay separate from other profiles.",
          "Seu progresso e seus favoritos ficam separados dos outros perfis.",
        )}
      </p>
      <form
        className="grid gap-[.54rem] [&_label]:mt-1 [&_label]:text-[.76rem] [&_label]:font-semibold"
        onSubmit={(event) => void create(event)}
      >
        <label htmlFor={fieldId}>{t("Nombre", "Name", "Nome")}</label>
        <input
          ref={name}
          id={fieldId}
          className="min-h-10 w-full rounded-brand border border-ui-line bg-ui-control px-[.65rem] py-2 text-ui-ink placeholder:text-ui-muted"
          data-focus="profile-name"
          autoFocus
          autoComplete="off"
          required
          maxLength={50}
        />
        {failure && (
          <p role="alert" className="text-[.77rem] text-brand-danger">
            {failure}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-[.66rem] mt-3 justify-end">
          <Button
            type="button"
            variant="secondary"
            data-focus="cancel-profile"
            onClick={() => modal.current?.close()}
          >
            {t("Cancelar", "Cancel", "Cancelar")}
          </Button>
          <Button
            type="submit"

            data-focus="save-profile"
            aria-disabled={busy}
          >
            {busy
              ? t("Creando…", "Creating…", "Criando…")
              : t("Crear perfil", "Create profile", "Criar perfil")}
            <ArrowRight size={18} aria-hidden="true" />
          </Button>
        </div>
      </form>
    </dialog>
  );
}
