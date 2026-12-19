import { useRef, type RefObject } from "react";
import { ArrowLeft, Check, LogOut, Plus, UsersRound } from "lucide-react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Profile } from "@/features/profiles/types/profile";
import { Brand } from "@/shared/components/brand";
import { RequestStatus } from "@/shared/components/request-status";
import { useProfiles } from "@/features/profiles/hooks/use-profiles";
import { ProfilePortrait } from "@/features/profiles/components/profile-portrait";
import { CreateProfileDialog } from "@/features/profiles/components/create-profile-dialog";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Button } from "@/shared/components/button";
import { openTvDialog } from "@/shared/platform/open-tv-dialog";

export function ProfileScreen({
  root,
  api,
  active,
  choose,
  back,
}: {
  root: RefObject<HTMLDivElement | null>;
  api: AuthenticatedClient;
  active: Profile | null;
  choose: (profile: Profile) => void;
  back: () => void;
}) {
  const t = useCopy();
  const { value, error, retry } = useProfiles(api);
  const modal = useRef<HTMLDialogElement>(null);
  return (
    <div
      ref={root}
      data-remote-scope
      tabIndex={-1}
      className="outline-none [&_[data-focus]:focus]:z-10 [&_[data-focus]:focus]:outline-3 [&_[data-focus]:focus]:outline-offset-4 [&_[data-focus]:focus]:outline-focus relative isolate flex min-h-dvh flex-col bg-[radial-gradient(ellipse_at_50%_10%,var(--tv-selected)_0%,var(--tv-panel)_48%,var(--tv-background)_80%)] px-[clamp(1rem,5vw,5rem)] py-[clamp(1rem,4vh,2rem)]"
    >
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Brand />
        <span className="inline-flex max-w-full items-center gap-2 truncate rounded-full border border-ui-line bg-ui-panel px-3 py-1.5 text-xs text-ui-muted">
          <UsersRound size={16} className="shrink-0" aria-hidden="true" /> {api.server.name}
        </span>
      </header>
      <main
        className="mx-auto flex w-full max-w-[60rem] flex-1 flex-col items-center justify-center gap-[clamp(1.25rem,4vh,2.5rem)] py-8 text-center"
        aria-labelledby="profiles-heading"
      >
        <header className="grid gap-3">
          <span className="block text-[.61rem] font-bold tracking-[.2em] text-ui-accent uppercase">
            {t("Perfiles", "Profiles", "Perfis")}
          </span>
          <h1
            id="profiles-heading"
            className="text-[clamp(2.25rem,1.25rem+3.5vw,4.5rem)] leading-[1.04] font-bold tracking-[-.055em] text-balance"
          >
            {t("¿Quién está viendo?", "Who's watching?", "Quem está assistindo?")}
          </h1>
          <p className="mx-auto max-w-120 text-[.9rem] text-ui-muted">
            {t(
              "Elige un perfil para volver a tus series, películas y favoritos.",
              "Choose a profile to return to your series, movies, and favorites.",
              "Escolha um perfil para voltar às suas séries, filmes e favoritos.",
            )}
          </p>
        </header>
        {value ? (
          <ul
            className="flex w-full flex-wrap justify-center gap-[clamp(.85rem,2vw,1.6rem)] px-2 py-2"
            aria-label={t("Perfiles disponibles", "Available profiles", "Perfis disponíveis")}
          >
            {value.map((profile) => (
              <li key={profile.id} className="min-w-0 basis-[clamp(6.75rem,15vw,9rem)]">
                <button
                  type="button"
                  data-focus={`profile:${profile.id}`}
                  className="group flex w-full cursor-pointer flex-col items-center gap-2 rounded-[1.1rem] border border-ui-line bg-ui-panel p-2.5 hover:border-ui-focus focus:border-ui-focus focus:bg-ui-selected motion-safe:transition-colors"
                  onClick={() => choose(profile)}
                >
                  <ProfilePortrait
                    profile={profile}
                    origin={api.server.url}
                    className="aspect-square w-full rounded-[.8rem] text-[clamp(1.8rem,4vw,3rem)]"
                  />
                  <span className="w-full truncate px-1 text-[.9rem] font-semibold">
                    {profile.name}
                  </span>
                  {active?.id === profile.id && (
                    <span className="inline-flex items-center gap-1 pb-1 text-xs text-ui-accent">
                      <Check size={14} aria-hidden="true" /> {t("Actual", "Current", "Atual")}
                    </span>
                  )}
                </button>
              </li>
            ))}
            <li className="basis-[clamp(6.75rem,15vw,9rem)]">
              <button
                type="button"
                data-focus="create-profile"
                className="group flex w-full cursor-pointer flex-col items-center gap-2 rounded-[1.1rem] border border-dashed border-ui-line bg-ui-panel p-2.5 hover:bg-ui-selected focus:bg-ui-selected motion-safe:transition-colors"
                onClick={(event) => openTvDialog(modal.current, event.currentTarget)}
              >
                <span className="grid aspect-square w-full place-items-center rounded-[.8rem] bg-ui-control text-ui-accent">
                  <Plus className="size-[clamp(1.6rem,3vw,2.8rem)]" aria-hidden="true" />
                </span>
                <span className="text-[.9rem] font-semibold">
                  {t("Añadir perfil", "Add profile", "Adicionar perfil")}
                </span>
              </button>
            </li>
          </ul>
        ) : (
          <RequestStatus error={error} retry={retry} />
        )}
        {value?.length === 0 && (
          <p className="text-[.83rem] text-ui-muted">
            {t(
              "Crea tu primer perfil para empezar.",
              "Create your first profile to get started.",
              "Crie seu primeiro perfil para começar.",
            )}
          </p>
        )}
      </main>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-ui-line pt-4">
        <span className="text-xs text-ui-muted">
          {t(
            "Flechas para moverte · OK para elegir",
            "Arrows to move · OK to select",
            "Setas para mover · OK para selecionar",
          )}
        </span>
        <Button
          type="button"
          variant="quiet"
          data-focus={active ? "cancel-profile-switch" : "sign-out"}
          onClick={back}
        >
          {active ? (
            <>
              <ArrowLeft size={18} aria-hidden="true" />{" "}
              {t("Volver a la biblioteca", "Back to library", "Voltar à biblioteca")}
            </>
          ) : (
            <>
              <LogOut size={18} aria-hidden="true" /> {t("Cerrar sesión", "Sign out", "Sair")}
            </>
          )}
        </Button>
      </footer>
      <CreateProfileDialog modal={modal} api={api} choose={choose} />
    </div>
  );
}
