import { Link, NavLink, Navigate, Outlet } from "react-router";
import { useTranslation } from "react-i18next";
import {
  Search,
  UserRound,
  Bookmark,
  UsersRound,
  LayoutDashboard,
  ChevronDown,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Brand } from "@/components/shared/brand";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/auth-store";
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
  const { t } = useTranslation();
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
      <header className="sticky top-0 z-20 border-b border-border bg-background">
        <div className="mx-auto flex max-w-[100rem] flex-wrap items-center gap-x-6 px-5 sm:px-9 lg:gap-x-10 lg:px-14">
          <Link
            to="/home"
            aria-label="Zynema"
            className="my-3 inline-flex shrink-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Brand />
          </Link>
          <nav
            aria-label={t("nav.catalogNavigation")}
            className="order-3 flex w-full min-w-0 gap-1 overflow-x-auto pb-2 lg:order-0 lg:w-auto lg:flex-1 lg:py-3"
          >
            {main.map(([path, label]) => (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) =>
                  cn(
                    "inline-flex h-10 shrink-0 items-center gap-2 rounded-md px-3 text-sm outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none",
                    isActive ? "bg-accent font-medium text-foreground" : "text-muted-foreground",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive ? (
                      <span
                        className="size-1.5 shrink-0 rounded-full bg-primary"
                        aria-hidden="true"
                      />
                    ) : null}
                    {t(`nav.${label}`)}
                  </>
                )}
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
                    "inline-flex size-10 items-center justify-center rounded-md outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                    isActive ? "bg-accent text-foreground" : "text-muted-foreground",
                  )
                }
              >
                <Icon aria-hidden="true" className="size-4" />
              </NavLink>
            ))}
            {canAdminister ? (
              <Button
                asChild
                variant="outline"
                size="icon"
                className="hidden sm:inline-flex"
                title={t("nav.admin")}
              >
                <Link to="/admin" aria-label={t("nav.admin")}>
                  <LayoutDashboard aria-hidden="true" />
                </Link>
              </Button>
            ) : null}
            <span className="mx-1 hidden h-5 w-px bg-border sm:block" aria-hidden="true" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="size-10 gap-2 px-0 md:w-auto md:px-2"
                  aria-label={t("nav.account")}
                  title={t("nav.account")}
                >
                  <UserRound aria-hidden="true" />
                  <span className="hidden max-w-36 truncate text-sm md:block">
                    {account?.name ?? t("nav.account")}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className="hidden size-3.5 text-muted-foreground md:block"
                  />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 max-w-[calc(100vw-2rem)]">
                {account ? (
                  <>
                    <DropdownMenuLabel className="truncate">{account.name}</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                  </>
                ) : null}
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
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link to="/admin">
                        <LayoutDashboard aria-hidden="true" />
                        {t("nav.admin")}
                      </Link>
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      <main
        id="catalog-content"
        tabIndex={-1}
        className="min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <Outlet />
      </main>
    </>
  );
}
