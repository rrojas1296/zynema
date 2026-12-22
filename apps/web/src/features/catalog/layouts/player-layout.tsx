import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import {
  Search,
  UserRound,
  Bookmark,
  UsersRound,
  LayoutDashboard,
  LogOut,
  LoaderCircle,
  ChevronDown,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Brand } from "@/components/shared/brand";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/auth-store";
import { useLogoutUser } from "@/features/auth/hooks/use-logout-user";
import { queryClient } from "@/lib/query-client";
import { cn } from "@/lib/utils";

const main = [
  ["/home", "home"],
  ["/movies", "movies"],
  ["/series", "series"],
] as const;
const utilities = [
  ["/search", "search", Search],
  ["/my-list", "favorites", Bookmark],
] as const;

export function PlayerLayout() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const logout = useLogoutUser();
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  const [scrolled, setScrolled] = useState(() => window.scrollY > 32);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 32);
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  const profile = useAuthStore((state) => state.profileId);
  const account = useAuthStore((state) => state.session?.account);
  if (!profile) return <Navigate to="/profiles" replace />;
  const canAdminister = account && account.role !== "USER";
  return (
    <>
      <a
        href="#catalog-content"
        className="sr-only fixed top-3 left-3 z-50 rounded-md bg-secondary px-3 py-2 text-sm outline-none focus:not-sr-only focus:ring-2 focus:ring-ring"
      >
        {t("nav.skipToContent")}
      </a>
      <header
        data-catalog-header
        className={cn(
          "fixed inset-x-0 top-0 z-40 text-white transition-[background-color,box-shadow] duration-300 motion-reduce:transition-none",
          scrolled
            ? "bg-background/95 shadow-lg shadow-black/20 backdrop-blur-md"
            : "bg-linear-to-b from-background/90 via-background/55 to-transparent",
        )}
      >
        <div className="mx-auto flex min-h-16 max-w-[100rem] flex-wrap items-center gap-x-2 px-4 sm:gap-x-6 sm:px-9 lg:min-h-20 lg:gap-x-10 lg:px-14">
          <Link
            to="/home"
            aria-label="Zynema"
            className="my-3 inline-flex shrink-0 rounded-md text-white outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Brand />
          </Link>
          <nav
            aria-label={t("nav.catalogNavigation")}
            className="order-3 flex w-full min-w-0 gap-6 overflow-x-auto pb-2 [scrollbar-width:none] lg:order-0 lg:w-auto lg:flex-1 lg:gap-7 lg:py-3"
          >
            {main.map(([path, label]) => (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) =>
                  cn(
                    "inline-flex h-10 shrink-0 items-center border-b-2 text-sm outline-none transition-colors hover:text-white/70 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none",
                    isActive
                      ? "border-white font-semibold text-white"
                      : "border-transparent text-white/75",
                  )
                }
              >
                {t(`nav.${label}`)}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            {utilities.map(([path, label, Icon]) => (
              <NavLink
                key={path}
                to={path}
                aria-label={t(`nav.${label}`)}
                title={t(`nav.${label}`)}
                className={({ isActive }) =>
                  cn(
                    "inline-flex size-11 items-center justify-center rounded-full outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                    isActive ? "surface-selected text-foreground" : "text-white/80",
                  )
                }
              >
                <Icon aria-hidden="true" className="size-5" />
              </NavLink>
            ))}
            {canAdminister ? (
              <Button
                asChild
                variant="outline"
                size="icon"
                className="hidden size-10 rounded-full border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white sm:inline-flex"
                title={t("nav.admin")}
              >
                <Link to="/admin" aria-label={t("nav.admin")}>
                  <LayoutDashboard aria-hidden="true" />
                </Link>
              </Button>
            ) : null}
            <span className="mx-1 hidden h-5 w-px bg-white/20 sm:block" aria-hidden="true" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="group size-11 min-w-0 shrink-0 gap-2 px-0 text-white hover:bg-white/10 hover:text-white data-[state=open]:bg-white/10 sm:w-auto sm:px-2"
                  aria-label={t("nav.account")}
                  title={account?.name ?? t("nav.account")}
                >
                  <UserRound aria-hidden="true" className="size-5 sm:hidden" />
                  <span className="hidden max-w-24 truncate text-sm sm:inline md:max-w-36">
                    {account?.name ?? t("nav.account")}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className="hidden size-3.5 shrink-0 text-white/70 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none sm:block"
                  />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 max-w-[calc(100vw-2rem)] sm:w-56">
                <DropdownMenuItem asChild>
                  <Link to="/account">
                    <UserRound aria-hidden="true" />
                    {t("nav.account")}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/profiles">
                    <UsersRound aria-hidden="true" />
                    {t("profiles.switch")}
                  </Link>
                </DropdownMenuItem>
                {canAdminister ? (
                  <DropdownMenuItem asChild>
                    <Link to="/admin">
                      <LayoutDashboard aria-hidden="true" />
                      {t("nav.admin")}
                    </Link>
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  disabled={logout.isPending}
                  onSelect={async () => {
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
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      <main
        id="catalog-content"
        tabIndex={-1}
        className="min-w-0 scroll-mt-32 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:scroll-mt-24"
      >
        <Feedback error={logout.error} />
        <Outlet />
      </main>
    </>
  );
}
