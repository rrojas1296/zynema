import { Fragment } from "react";
import { Dialog } from "radix-ui";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import {
  ChevronRight,
  House,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
  Server,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AdminBreadcrumb } from "@/features/admin/utils/admin-breadcrumbs";
import { useUiStore } from "@/stores/ui-store";

export function AdminHeader({
  breadcrumbs,
  serverName,
  mobileDialog = false,
}: {
  breadcrumbs: AdminBreadcrumb[];
  serverName: string;
  mobileDialog?: boolean;
}) {
  const { t } = useTranslation();
  const collapsed = useUiStore((state) => state.collapsed);
  const toggle = useUiStore((state) => state.toggleSidebar);
  return (
    <header className="surface-header sticky top-0 z-30 flex min-h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-background px-4 py-3 sm:px-5 lg:px-9">
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        {mobileDialog ? (
          <Dialog.Close asChild>
            <Button type="button" variant="outline" size="icon" aria-label={t("adminUi.closeMenu")}>
              <X aria-hidden="true" />
            </Button>
          </Dialog.Close>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="hidden shrink-0 md:inline-flex"
              aria-controls="admin-sidebar"
              aria-expanded={!collapsed}
              aria-label={t(collapsed ? "browseUi.expandSidebar" : "browseUi.collapseSidebar", {
                defaultValue: collapsed ? "Expand sidebar" : "Collapse sidebar",
              })}
              title={t(collapsed ? "browseUi.expandSidebar" : "browseUi.collapseSidebar", {
                defaultValue: collapsed ? "Expand sidebar" : "Collapse sidebar",
              })}
              onClick={toggle}
            >
              {collapsed ? (
                <PanelLeftOpen aria-hidden="true" />
              ) : (
                <PanelLeftClose aria-hidden="true" />
              )}
            </Button>
            <Dialog.Trigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="shrink-0 md:hidden"
                aria-label={t("nav.openMenu")}
              >
                <PanelLeft aria-hidden="true" />
              </Button>
            </Dialog.Trigger>
          </>
        )}
        <nav aria-label={t("nav.breadcrumb")} className="min-w-0 text-sm">
          <ol className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            {breadcrumbs.map((crumb, index) => (
              <Fragment key={`${crumb.label}-${index}`}>
                {index > 0 ? (
                  <li aria-hidden="true">
                    <ChevronRight className="size-3.5 text-muted-foreground" />
                  </li>
                ) : null}
                <li className="min-w-0">
                  {crumb.to ? (
                    <Link
                      to={crumb.to}
                      className="rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {t(crumb.label)}
                    </Link>
                  ) : (
                    <span aria-current="page" className="font-medium">
                      {t(crumb.label)}
                    </span>
                  )}
                </li>
              </Fragment>
            ))}
          </ol>
        </nav>
      </div>
      <div className="flex shrink-0 items-center gap-3 sm:gap-5">
        <div className="hidden min-w-0 items-center gap-2 border-r border-border pr-5 text-sm text-muted-foreground lg:flex">
          <Server className="size-4 shrink-0" aria-hidden="true" />
          <span className="max-w-40 truncate" title={serverName}>
            {serverName}
          </span>
        </div>
        <Button asChild variant="ghost" className="shrink-0 px-2.5 sm:px-3">
          <Link to="/home" aria-label={t("nav.goHome")}>
            <House aria-hidden="true" />
            <span className="hidden sm:inline">{t("nav.goHome")}</span>
          </Link>
        </Button>
      </div>
    </header>
  );
}
