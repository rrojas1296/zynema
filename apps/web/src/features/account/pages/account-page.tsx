import { Link, NavLink, Outlet, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  House,
  SlidersHorizontal,
  ShieldCheck,
  UsersRound,
  Server,
  LogOut,
  LoaderCircle,
} from "lucide-react";
import { Brand } from "@/components/shared/brand";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { useLogoutUser } from "@/features/auth/hooks/use-logout-user";
import { queryClient } from "@/lib/query-client";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";

const sections = [
  ["/account", "accountUi.overview", House],
  ["/account/preferences", "account.preferences", SlidersHorizontal],
  ["/account/security", "account.security", ShieldCheck],
  ["/account/profiles", "nav.profiles", UsersRound],
  ["/account/server", "account.server", Server],
] as const;

export function AccountPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const logout = useLogoutUser();
  const account = useAuthStore((state) => state.session?.account);
  const initials = account?.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toLocaleUpperCase(i18n.language);
  return (
    <>
      <a
        href="#account-content"
        className="sr-only fixed top-3 left-3 z-50 rounded-md bg-secondary px-3 py-2 text-sm outline-none focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:ring-2 focus:ring-ring"
      >
        {t("nav.skipToContent")}
      </a>
      <header className="surface-header border-b border-border bg-background">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link
            to="/home"
            aria-label="Zynema"
            className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Brand />
          </Link>
          <Button asChild variant="outline">
            <Link to="/home">
              <ArrowLeft aria-hidden="true" />
              {t("accountUi.backToLibrary")}
            </Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        <div className="mb-8">
          <h1 className="text-3xl font-semibold tracking-tight">{t("nav.account")}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            {t("accountUi.description")}
          </p>
        </div>
        <div className="grid min-w-0 gap-8 lg:grid-cols-[224px_minmax(0,1fr)] lg:gap-12">
          <aside className="min-w-0 lg:self-start lg:rounded-xl lg:border lg:border-border lg:bg-sidebar lg:surface-sidebar lg:p-3">
            <div className="mb-5 flex items-center gap-3">
              <div
                className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold"
                aria-hidden="true"
              >
                {initials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium" title={account?.name}>
                  {account?.name}
                </p>
                <p className="truncate text-xs text-muted-foreground" title={account?.email}>
                  {account?.email}
                </p>
              </div>
            </div>
            <nav
              aria-label={t("nav.account")}
              className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
            >
              {sections.map(([path, label, Icon]) => (
                <NavLink
                  key={path}
                  to={path}
                  end={path === "/account"}
                  className={({ isActive }) =>
                    cn(
                      "inline-flex h-10 shrink-0 items-center gap-2.5 rounded-md px-3 text-sm outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none",
                      isActive
                        ? "surface-selected font-medium text-foreground"
                        : "text-muted-foreground",
                    )
                  }
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  {t(label)}
                </NavLink>
              ))}
            </nav>
            <div className="mt-3 border-t border-border pt-3 lg:mt-6">
              <Button
                type="button"
                variant="ghost"
                className="justify-start text-destructive lg:w-full"
                disabled={logout.isPending}
                onClick={async () => {
                  try {
                    await logout.mutateAsync();
                  } catch {
                    return;
                  }
                  useAuthStore.getState().clear();
                  queryClient.clear();
                  void i18n.changeLanguage("es");
                  await navigate("/login", { replace: true });
                }}
              >
                {logout.isPending ? (
                  <LoaderCircle
                    className="animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                ) : (
                  <LogOut aria-hidden="true" />
                )}
                {t("auth.logout")}
              </Button>
              <Feedback error={logout.error} />
            </div>
          </aside>
          <div
            id="account-content"
            tabIndex={-1}
            className="min-w-0 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Outlet />
          </div>
        </div>
      </main>
    </>
  );
}
