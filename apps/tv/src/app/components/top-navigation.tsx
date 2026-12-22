import { ChevronDown, Search, Settings2 } from "lucide-react";
import type { CatalogTab } from "@/features/catalog/types/catalog";
import type { Profile } from "@/features/profiles/types/profile";
import type { Route } from "@/app/navigation/routes";
import { Brand } from "@/shared/components/brand";
import { ProfilePortrait } from "@/features/profiles/components/profile-portrait";
import { useCopy } from "@/features/settings/hooks/use-locales";

const navigation = [
  ["home", "Inicio", "Home", "Início"],
  ["series", "Series", "Series", "Séries"],
  ["movies", "Películas", "Movies", "Filmes"],
  ["favorites", "Mi lista", "My list", "Minha lista"],
] as const;

const utilityClass =
  "flex size-[2.5rem] shrink-0 cursor-pointer items-center justify-center rounded-full border border-transparent text-ui-accent hover:tv-surface-panel hover:text-ui-ink aria-[current=page]:border-ui-input aria-[current=page]:text-ui-ink";

export function TopNavigation({
  section,
  select,
  profile,
  origin,
  switchProfile,
  openSettings,
  solid,
}: {
  section: Route["name"];
  select: (tab: "home" | CatalogTab) => void;
  profile: Profile;
  origin: string;
  switchProfile: () => void;
  openSettings: () => void;
  solid: boolean;
}) {
  const t = useCopy();
  return (
    <header
      data-tv-navigation
      data-solid={solid}
      className="tv-navigation absolute inset-x-0 top-0 z-20 grid min-h-[var(--tv-nav-height)] min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-[clamp(1rem,3.7vw,3.7rem)] gap-y-1 px-[var(--tv-gutter)] py-[.65rem] min-[1100px]:grid-cols-[auto_minmax(0,1fr)_auto]"
    >
      <div className="w-[7.5rem] [&>img]:max-w-full">
        <Brand />
      </div>
      <nav
        className="col-span-2 row-start-2 flex min-w-0 items-center justify-center gap-[clamp(.65rem,2vw,2rem)] min-[1100px]:col-span-1 min-[1100px]:col-start-2 min-[1100px]:row-start-1 min-[1100px]:justify-start"
        aria-label={t("Menú principal", "Main menu", "Menu principal")}
      >
        {navigation.map(([name, es, en, pt]) => (
          <button
            type="button"
            className="tv-nav-link min-h-[2.5rem] shrink-0 cursor-pointer whitespace-nowrap px-1 py-2 text-[.84rem] font-medium text-ui-accent hover:text-ui-ink aria-[current=page]:text-ui-ink"
            key={name}
            data-focus={`nav:${name}`}
            aria-current={name === section ? "page" : undefined}
            onClick={() => select(name)}
          >
            {t(es, en, pt)}
          </button>
        ))}
      </nav>
      <div className="col-start-2 row-start-1 flex items-center gap-[.4rem] min-[1100px]:col-start-3">
        <button
          type="button"
          className={utilityClass}
          data-focus="nav:search"
          aria-label={t("Buscar", "Search", "Buscar")}
          aria-current={section === "search" ? "page" : undefined}
          onClick={() => select("search")}
        >
          <Search size={23} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={utilityClass}
          data-focus="nav:settings"
          aria-label={t("Configuración", "Settings", "Configurações")}
          aria-current={section === "settings" ? "page" : undefined}
          onClick={openSettings}
        >
          <Settings2 size={22} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ml-2 flex min-h-[2.5rem] shrink-0 cursor-pointer items-center gap-2 rounded-full border border-transparent px-1 text-ui-accent hover:border-ui-input"
          data-focus="profile-switch"
          aria-label={`${t("Cambiar perfil", "Switch profile", "Trocar perfil")}: ${profile.name}`}
          title={profile.name}
          onClick={switchProfile}
        >
          <ProfilePortrait
            profile={profile}
            origin={origin}
            className="size-[2rem] shrink-0 rounded-full text-xs"
          />
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
