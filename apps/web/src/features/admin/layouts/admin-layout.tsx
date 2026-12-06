import { useEffect, useRef, useState } from "react";
import { Dialog } from "radix-ui";
import { Outlet, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { Sidebar } from "@/components/ui/sidebar";
import { AdminHeader } from "@/features/admin/components/admin-header";
import { AdminNavigation } from "@/features/admin/components/admin-navigation";
import { useDiscoverServer } from "@/features/connection/hooks/use-discover-server";
import { useUiStore } from "@/stores/ui-store";
import { adminBreadcrumbs } from "@/features/admin/utils/admin-breadcrumbs";

export function AdminLayout() {
  const { t } = useTranslation();
  const { pathname, key } = useLocation();
  const collapsed = useUiStore((state) => state.collapsed);
  const { data: server } = useDiscoverServer();
  const breadcrumbs = adminBreadcrumbs(pathname);
  const content = useRef<HTMLElement>(null);
  const openedAt = useRef(key);
  const [mobileMenu, setMobileMenu] = useState({ key, open: false });
  if (mobileMenu.key !== key) setMobileMenu({ key, open: false });
  useEffect(() => {
    content.current?.focus({ preventScroll: true });
  }, [pathname]);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setMobileMenu((current) => ({ ...current, open: false }));
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);
  return (
    <Dialog.Root
      open={mobileMenu.open && mobileMenu.key === key}
      onOpenChange={(open) => {
        if (open) openedAt.current = key;
        setMobileMenu({ key, open });
      }}
    >
      <div className="flex min-h-dvh bg-background text-foreground">
        <a
          href="#admin-content"
          className="sr-only top-3 left-3 z-50 rounded-md bg-secondary px-3 py-2 text-sm outline-none focus:not-sr-only focus:fixed focus:ring-2 focus:ring-ring"
        >
          {t("nav.skipToContent")}
        </a>
        <Sidebar
          collapsed={collapsed}
          mobileHeader={
            <AdminHeader
              breadcrumbs={breadcrumbs}
              serverName={server?.name ?? "Zynema"}
              mobileDialog
            />
          }
          onCloseAutoFocus={(event) => {
            if (openedAt.current !== key) {
              event.preventDefault();
              content.current?.focus({ preventScroll: true });
            }
          }}
        >
          <AdminNavigation />
        </Sidebar>
        <div className="min-w-0 flex-1">
          <AdminHeader breadcrumbs={breadcrumbs} serverName={server?.name ?? "Zynema"} />
          <main
            id="admin-content"
            ref={content}
            tabIndex={-1}
            className="mx-auto w-full max-w-7xl px-5 pt-7 pb-20 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:px-9 lg:pt-9"
          >
            <Outlet />
          </main>
        </div>
      </div>
    </Dialog.Root>
  );
}
