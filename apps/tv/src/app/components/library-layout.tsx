import { type ReactNode, type RefObject } from "react";
import type { Profile } from "@/features/profiles/types/profile";
import type { CatalogTab } from "@/features/catalog/types/catalog";
import type { Route } from "@/app/navigation/routes";
import { SideNavigation } from "@/app/components/side-navigation";

export function LibraryLayout({
  view,
  content,
  route,
  pageKey,
  select,
  profile,
  origin,
  switchProfile,
  openSettings,
  children,
}: {
  view: RefObject<HTMLDivElement | null>;
  content: RefObject<HTMLElement | null>;
  route: Route;
  pageKey: string;
  select: (tab: "home" | CatalogTab) => void;
  profile: Profile;
  origin: string;
  switchProfile: () => void;
  openSettings: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="tv-surface-wash grid h-dvh grid-cols-[7rem_minmax(0,1fr)] overflow-hidden min-[721px]:grid-cols-[clamp(9rem,14vw,12rem)_minmax(0,1fr)] outline-none [&_[data-focus]:focus]:z-10 [&_[data-focus]:focus]:outline-3 [&_[data-focus]:focus]:outline-offset-4 [&_[data-focus]:focus]:outline-focus"
      ref={view}
      data-remote-scope
    >
      <SideNavigation
        section={route.name}
        select={select}
        profile={profile}
        origin={origin}
        switchProfile={switchProfile}
        openSettings={openSettings}
      />
      <main
        tabIndex={-1}
        ref={content}
        className="relative min-w-0 overflow-auto outline-none [scrollbar-width:thin]"
        key={pageKey}
      >
        {children}
      </main>
    </div>
  );
}
