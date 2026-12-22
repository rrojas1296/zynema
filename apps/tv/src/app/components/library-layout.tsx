import { useState, type ReactNode, type RefObject } from "react";
import type { Profile } from "@/features/profiles/types/profile";
import type { CatalogTab } from "@/features/catalog/types/catalog";
import type { Route } from "@/app/navigation/routes";
import { TopNavigation } from "@/app/components/top-navigation";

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
  const cinematic = route.name === "home" || route.name === "detail";
  const [scrolledPage, setScrolledPage] = useState<string | null>(null);
  return (
    <div
      className="relative h-dvh overflow-hidden bg-ui-background outline-none [&_[data-focus]:focus]:z-10 [&_[data-focus]:focus]:outline-3 [&_[data-focus]:focus]:outline-offset-4 [&_[data-focus]:focus]:outline-focus"
      ref={view}
      data-remote-scope
    >
      <TopNavigation
        section={route.name}
        select={select}
        profile={profile}
        origin={origin}
        switchProfile={switchProfile}
        openSettings={openSettings}
        solid={!cinematic || scrolledPage === pageKey}
      />
      <main
        tabIndex={-1}
        ref={content}
        className={`relative h-full min-w-0 overflow-auto outline-none [scrollbar-width:thin] [scroll-padding-top:calc(var(--tv-nav-height)+1rem)] [scroll-padding-bottom:1rem] ${cinematic ? "" : "pt-[var(--tv-nav-height)]"}`}
        key={pageKey}
        onScroll={(event) => setScrolledPage(event.currentTarget.scrollTop > 32 ? pageKey : null)}
      >
        {children}
      </main>
    </div>
  );
}
