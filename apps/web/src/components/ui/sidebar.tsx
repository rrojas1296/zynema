import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

export function Sidebar({
  collapsed,
  children,
  onCloseAutoFocus,
  mobileHeader,
}: {
  collapsed: boolean;
  children: ReactNode;
  mobileHeader: ReactNode;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <aside
        id="admin-sidebar"
        className={cn(
          "surface-sidebar sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden border-r border-border bg-sidebar transition-[width] duration-200 motion-reduce:transition-none md:flex",
          collapsed ? "w-16" : "w-56",
        )}
      >
        {children}
      </aside>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/70 md:hidden" />
        <Dialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={onCloseAutoFocus}
          className="fixed inset-0 z-50 flex flex-col outline-none md:hidden"
        >
          <Dialog.Title className="sr-only">{t("nav.admin")}</Dialog.Title>
          {mobileHeader}
          <div className="flex min-h-0 flex-1">
            <div className="surface-sidebar flex w-64 max-w-[calc(100vw-4rem)] flex-col border-r border-border bg-sidebar">
              {children}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                tabIndex={-1}
                className="flex-1"
                aria-label={t("adminUi.closeMenu")}
              />
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </>
  );
}
