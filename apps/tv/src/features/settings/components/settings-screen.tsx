import {
  ArrowLeft,
  ChevronRight,
  LogOut,
  Monitor,
  Server,
  Settings2,
  UsersRound,
} from "lucide-react";
import { useId } from "react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Account } from "@/features/auth/types/session";
import type { Profile } from "@/features/profiles/types/profile";
import { SubscriptionDetails, type SubscriptionState } from "@/features/subscription/subscription-screen";
import { detectPlatform } from "@/shared/platform/tv-platform";
import { Button } from "@/shared/components/button";
import { LoadingState } from "@/shared/components/loading-state";
import type { useAccountPreferences } from "../hooks/use-account-preferences";
import { useCopy } from "../hooks/use-locales";
import { useSettingsActions } from "../hooks/use-settings-actions";
import { AccountPreferencesForm } from "./account-preferences-form";
import { ConfirmAction } from "./confirm-action";
import { SettingsHeading } from "./settings-heading";

const panel =
  "min-w-0 rounded-2xl border border-ui-line tv-surface-panel p-[clamp(1.125rem,2.6vw,2rem)]";

export function SettingsScreen({
  api,
  account,
  profile,
  accountPreferences,
  subscription,
  back,
  switchProfile,
  logout,
  changeServer,
}: {
  api: AuthenticatedClient;
  account: Account;
  profile: Profile;
  accountPreferences: ReturnType<typeof useAccountPreferences>;
  subscription: SubscriptionState;
  back: () => void;
  switchProfile: () => void;
  logout: () => Promise<void>;
  changeServer: () => Promise<void>;
}) {
  const group = useId();
  const t = useCopy();
  const { busy, run } = useSettingsActions();
  const platforms = {
    tizen: "Samsung · Tizen",
    webos: "LG · webOS",
    browser: t("Navegador", "Browser", "Navegador"),
  };
  return (
    <div className="@container mx-auto max-w-[70rem] px-[var(--tv-gutter)] pt-6 pb-12">
      <header className="mb-7 grid justify-items-start gap-3">
        <Button variant="quiet" data-focus="settings-back" onClick={back}>
          <ArrowLeft size={18} aria-hidden="true" /> {t("Volver", "Back", "Voltar")}
        </Button>
        <h1 className="tv-page-heading wrap-anywhere">
          {t("Configuración", "Settings", "Configurações")}
        </h1>
        <p className="text-sm text-ui-muted">
          {t(
            "Personaliza la aplicación y administra esta sesión.",
            "Customize the app and manage this session.",
            "Personalize o aplicativo e gerencie esta sessão.",
          )}
        </p>
      </header>
      <div className="grid gap-6">
        <section className={panel} aria-labelledby={`${group}-preferences`}>
          <SettingsHeading icon={<Settings2 size={21} />} id={`${group}-preferences`}>
            {t("Preferencias de la cuenta", "Account preferences", "Preferências da conta")}
          </SettingsHeading>
          <p className="mt-3 text-sm text-ui-muted">
            {t(
              "Se sincronizan con los demás dispositivos de tu cuenta.",
              "These sync with other devices on your account.",
              "Elas são sincronizadas com os outros dispositivos da sua conta.",
            )}
          </p>
          {accountPreferences.draft ? (
            <AccountPreferencesForm
              draft={accountPreferences.draft}
              status={accountPreferences.status}
              change={accountPreferences.change}
              retry={accountPreferences.retrySave}
            />
          ) : accountPreferences.error ? (
            <div className="mt-3 grid justify-items-start gap-3">
              <p role="alert" className="text-sm">
                {t(
                  "No se pudieron cargar las preferencias.",
                  "Could not load preferences.",
                  "Não foi possível carregar as preferências.",
                )}
              </p>
              <Button
                variant="secondary"
                data-focus="settings-retry"
                onClick={accountPreferences.retry}
              >
                {t("Reintentar", "Retry", "Tentar novamente")}
              </Button>
            </div>
          ) : (
            <LoadingState layout="region" label={t("Cargando…", "Loading…", "Carregando…")} />
          )}
        </section>
        <div className="grid gap-6 @min-[36rem]:grid-cols-2">
          <section className={panel} aria-labelledby={`${group}-session`}>
            <SettingsHeading icon={<UsersRound size={21} />} id={`${group}-session`}>
              {t("Cuenta y perfil", "Account and profile", "Conta e perfil")}
            </SettingsHeading>
            <p className="mt-4 text-sm text-ui-muted wrap-anywhere">
              {account.name} · {profile.name}
            </p>
            <SubscriptionDetails subscription={subscription} />
            <div className="mt-5 flex flex-wrap gap-3">
              <Button variant="secondary" data-focus="settings-profile" onClick={switchProfile}>
                {t("Cambiar perfil", "Switch profile", "Trocar perfil")}{" "}
                <ChevronRight size={16} aria-hidden="true" />
              </Button>
              <ConfirmAction
                disabled={busy}
                focusKey="logout"
                icon={<LogOut size={17} />}
                label={t("Cerrar sesión", "Sign out", "Sair")}
                description={t(
                  "Tendrás que iniciar sesión otra vez para acceder a tu biblioteca en este televisor.",
                  "You'll need to sign in again to access your library on this TV.",
                  "Você precisará entrar novamente para acessar sua biblioteca nesta TV.",
                )}
                action={() => run(logout)}
              />
            </div>
          </section>
          <section className={panel} aria-labelledby={`${group}-connection`}>
            <SettingsHeading icon={<Server size={21} />} id={`${group}-connection`}>
              {t("Servidor y dispositivo", "Server and device", "Servidor e dispositivo")}
            </SettingsHeading>
            <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm max-[425px]:grid-cols-1">
              <dt className="text-ui-muted">{t("Servidor", "Server", "Servidor")}</dt>
              <dd className="wrap-anywhere">{api.server.name}</dd>
              <dt className="text-ui-muted">{t("Dirección", "Address", "Endereço")}</dt>
              <dd className="wrap-anywhere">{api.server.url}</dd>
              <dt className="text-ui-muted">{t("Plataforma", "Platform", "Plataforma")}</dt>
              <dd>{platforms[detectPlatform()]}</dd>
            </dl>
            <div className="mt-5">
              <ConfirmAction
                disabled={busy}
                focusKey="settings-server"
                icon={<Monitor size={17} />}
                label={t("Cambiar servidor", "Change server", "Trocar servidor")}
                description={t(
                  "Se cerrará esta sesión y podrás introducir la dirección de otro servidor Zynema.",
                  "You'll be signed out and can enter the address of another Zynema server.",
                  "A sessão será encerrada e você poderá inserir o endereço de outro servidor Zynema.",
                )}
                action={() => run(changeServer)}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
