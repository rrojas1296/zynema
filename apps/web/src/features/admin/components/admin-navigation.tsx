import {
  Monitor,
  Clapperboard,
  LayoutDashboard,
  Play,
  Server,
  Users,
  ListFilter,
  Activity,
  ScanLine,
  Upload,
  Trash,
  Settings,
  Receipt,
  CircleUserRound,
  ChevronsUpDown,
} from "lucide-react";
import { Link, NavLink, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { Brand } from "@/components/shared/brand";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";
import { useAuthStore } from "@/stores/auth-store";

const groups = [
  {
    label: "nav.content",
    links: [
      ["/admin", "dashboard", LayoutDashboard],
      ["/admin/media", "media", Clapperboard],
      ["/admin/uploads", "uploads", Upload],
      ["/admin/genres", "genres", ListFilter],
    ],
  },
  {
    label: "nav.management",
    links: [
      ["/admin/storage", "storage", Server],
      ["/admin/users", "users", Users],
      ["/admin/payments", "payments", Receipt],
      ["/admin/devices", "devices", Monitor],
    ],
  },
  {
    label: "nav.system",
    links: [
      ["/admin/activity", "activity", Activity],
      ["/admin/processing", "processing", ScanLine],
      ["/admin/trash", "trash", Trash],
      ["/admin/settings", "settings", Settings],
    ],
  },
] as const;

export function AdminNavigation() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const collapsed = useUiStore((state) => state.collapsed);
  const account = useAuthStore((state) => state.session?.account);
  const legacyMedia = /^\/admin\/(movies|series|imports)(\/|$)/.test(pathname);
  return (
    <>
      <div className="flex h-16 shrink-0 items-center gap-2 border-b border-border px-3">
        <Link
          to="/admin"
          aria-label="Zynema"
          className="inline-flex min-w-0 flex-1 overflow-hidden rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Brand compact={collapsed} />
        </Link>
      </div>
      <nav
        aria-label={t("nav.admin")}
        className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-5"
      >
        {groups.map((group) => (
          <div key={group.label} role="group" aria-label={t(group.label)}>
            <p
              className={cn(
                "mb-2 truncate px-2.5 text-xs font-medium text-muted-foreground",
                collapsed && "md:sr-only",
              )}
            >
              {t(group.label)}
            </p>
            <ul className="space-y-1">
              {group.links
                .filter(([, label]) => label !== "settings" || account?.role === "ROOT")
                .map(([path, label, Icon]) => (
                  <li key={path}>
                    <NavLink
                      to={path}
                      end={path === "/admin"}
                      title={t(label === "payments" ? "billing.reviewTitle" : `nav.${label}`)}
                      aria-current={label === "media" && legacyMedia ? "page" : undefined}
                      className={({ isActive }) =>
                        cn(
                          "flex h-9 min-w-9 items-center gap-3 rounded-md border border-transparent px-2.5 text-sm outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                          isActive || (label === "media" && legacyMedia)
                            ? "surface-selected border-input font-medium text-foreground"
                            : "text-muted-foreground hover:text-foreground",
                        )
                      }
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span className={cn("truncate", collapsed && "md:sr-only")}>
                        {t(label === "payments" ? "billing.reviewTitle" : `nav.${label}`)}
                      </span>
                    </NavLink>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="mt-auto grid shrink-0 gap-2 border-t border-border p-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="h-10 w-full min-w-0 justify-start gap-2 px-2.5"
              aria-label={t("nav.account")}
              title={t("nav.account")}
            >
              <CircleUserRound className="size-5 shrink-0" aria-hidden="true" />
              <span className={cn("min-w-0 flex-1 truncate text-left", collapsed && "md:sr-only")}>
                {account?.name ?? t("nav.account")}
              </span>
              <ChevronsUpDown
                className={cn("size-3.5 shrink-0 text-muted-foreground", collapsed && "md:hidden")}
                aria-hidden="true"
              />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-56 max-w-[calc(100vw-2rem)]">
            <DropdownMenuLabel className="truncate">
              {account?.email ?? t("nav.account")}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="h-9">
              <Link to="/account">
                <CircleUserRound aria-hidden="true" />
                {t("nav.account")}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="h-9">
              <Link to="/profiles">
                <Play aria-hidden="true" />
                {t("profiles.switch")}
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </>
  );
}
