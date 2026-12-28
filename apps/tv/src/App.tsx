import { useCallback, useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { LoginForm } from "@/features/auth/components/login-form";
import { PasswordForm } from "@/features/auth/components/password-form";
import { RestoreSessionScreen } from "@/features/auth/components/restore-session-screen";
import { useTvSession } from "@/features/auth/hooks/use-tv-session";
import { CatalogScreen } from "@/features/catalog/components/catalog-screen";
import { DetailScreen } from "@/features/catalog/components/detail-screen";
import { HomeScreen } from "@/features/catalog/components/home-screen";
import { SearchScreen } from "@/features/catalog/components/search-screen";
import { ProfileScreen } from "@/features/profiles/components/profile-screen";
import type { Profile } from "@/features/profiles/types/profile";
import { ConnectForm } from "@/features/server/components/connect-form";
import { SettingsScreen } from "@/features/settings/components/settings-screen";
import { SubscriptionScreen } from "@/features/subscription/subscription-screen";
import { hasSubscriptionAccess } from "@/features/subscription/subscription";
import { useSubscription } from "@/features/subscription/use-subscription";
import { useAccountPreferences } from "@/features/settings/hooks/use-account-preferences";
import { LocalesContext, useCopy } from "@/features/settings/hooks/use-locales";
import { loadPreferences } from "@/features/settings/store/preferences-storage";
import { Button } from "@/shared/components/button";
import { useRemote } from "@/shared/hooks/use-remote";
import { registerMediaKeys } from "@/shared/platform/tv-platform";
import { LibraryLayout } from "./app/components/library-layout";
import { PlaybackRoute } from "./app/components/player-route";
import type { Stage } from "./app/navigation/routes";
import { useRouteFocus } from "./app/navigation/use-route-focus";
import { useTvNavigation } from "./app/navigation/use-tv-navigation";

export default function App() {
  const [legacyPreferences] = useState(loadPreferences);
  const navigation = useTvNavigation();
  const { reset, view, content, entry, route, goBack } = navigation;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [selectingProfile, setSelectingProfile] = useState(false);
  const resetViewer = useCallback(() => {
    setProfile(null);
    setSelectingProfile(false);
    reset();
  }, [reset]);
  const session = useTvSession(resetViewer);
  const { server, account, client: api, restore, disconnect, logout } = session;
  const accountId = account && !account.mustChangePassword ? account.id : undefined;
  const subscription = useSubscription(restore === "ready" ? api : null, accountId, resetViewer);
  const canWatch = hasSubscriptionAccess(subscription.value);
  const accountPreferences = useAccountPreferences(api, accountId, canWatch);
  const preferences = accountPreferences.value ?? legacyPreferences;
  const locale = accountPreferences.value?.locale ?? "es";
  const metadataLocale = accountPreferences.value?.metadataLocale ?? "es";
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  const stage: Stage =
    restore !== "ready"
      ? `restore-${restore}`
      : !server
        ? "connect"
        : !account
          ? "login"
          : account.mustChangePassword
            ? "password"
            : !canWatch
              ? "subscription"
              : !profile || selectingProfile
                ? "profiles"
                : route.name;

  const back = useCallback(() => {
    switch (stage) {
      case "connect":
      case "home":
      case "restore-loading":
      case "restore-error":
      case "subscription":
        return false;
      case "login":
        disconnect();
        break;
      case "profiles":
        if (profile) setSelectingProfile(false);
        else void logout();
        break;
      case "password":
        void logout();
        break;
      default:
        goBack();
    }
    return true;
  }, [stage, profile, disconnect, logout, goBack]);

  useRemote(back);
  useEffect(registerMediaKeys, []);
  useRouteFocus(view, content, entry, stage, profile?.id);

  function switchProfile() {
    navigation.rememberCurrent();
    setSelectingProfile(true);
  }
  function chooseProfile(next: Profile) {
    setProfile(next);
    setSelectingProfile(false);
    reset();
  }
  async function changeServer() {
    await logout();
    disconnect();
  }

  return <LocalesContext value={{ locale, metadataLocale }}>{renderScreen()}</LocalesContext>;

  function renderScreen() {
    if (restore !== "ready")
      return (
        <RestoreSessionScreen
          {...{ view, restore, restoreMessage: session.restoreMessage }}
          retry={session.retryRestore}
          discard={session.discardRestore}
        />
      );
    if (stage === "subscription")
      return (
        <AuthLayout view={view}>
          <SubscriptionScreen subscription={subscription} logout={logout} />
        </AuthLayout>
      );
    if (stage === "profiles" && api)
      return (
        <ProfileScreen root={view} api={api} active={profile} back={back} choose={chooseProfile} />
      );
    if (!server || !account || account.mustChangePassword || !profile || !api) {
      return (
        <AuthLayout view={view}>
          {!server ? (
            <ConnectForm accept={session.connect} />
          ) : !account ? (
            <LoginForm
              server={server}
              login={session.login}
              warning={session.warning}
              change={disconnect}
            />
          ) : api && account.mustChangePassword ? (
            <PasswordForm api={api} back={back} />
          ) : null}
        </AuthLayout>
      );
    }
    if (route.name === "player")
      return (
        <PlaybackRoute
          {...{ view, api, route, profile, preferences, back }}
          selectEpisode={navigation.selectEpisode}
        />
      );

    const open = navigation.openTitle;
    return (
      <LibraryLayout
        {...{ view, content, route, profile, switchProfile }}
        pageKey={route.name === "detail" ? `detail:${route.item.id}` : route.name}
        origin={server.url}
        select={navigation.selectSection}
        openSettings={() => {
          if (route.name !== "settings") navigation.push({ name: "settings" });
        }}
      >
        {route.name === "home" ? (
          <HomeScreen {...{ api, profile, open }} watch={navigation.watch} />
        ) : route.name === "settings" ? (
          <SettingsScreen
            {...{
              api,
              account,
              profile,
              accountPreferences,
              subscription,
              back,
              switchProfile,
              logout,
              changeServer,
            }}
          />
        ) : route.name === "detail" ? (
          <>
            <DetailBack back={back} />
            <DetailScreen
              {...{ api, profile, open }}
              watch={navigation.watch}
              item={route.item}
              episodeId={route.episodeId}
              focusedEpisodeId={
                entry.focus?.startsWith("episode:") ? entry.focus.slice(8) : undefined
              }
            />
          </>
        ) : route.name === "search" ? (
          <SearchScreen
            {...{ api, profile }}
            open={navigation.openSearchResult}
            term={route.term}
            page={route.page}
            allResults={route.allResults ?? false}
          />
        ) : (
          <CatalogScreen
            {...{ api, profile, open }}
            tab={route.name}
            page={route.page}
            term={route.term}
            update={(page, term) => navigation.replace({ ...route, page, term })}
          />
        )}
      </LibraryLayout>
    );
  }
}

function DetailBack({ back }: { back: () => void }) {
  const t = useCopy();
  return (
    <Button variant="back" data-focus="detail-back" onClick={back}>
      <ArrowLeft size={20} aria-hidden="true" /> {t("Volver", "Back", "Voltar")}
    </Button>
  );
}
