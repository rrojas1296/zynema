import { Film, Heart, House, Search, Settings2, Tv } from "lucide-react";
import type { CatalogTab } from "@/features/catalog/types/catalog";
import type { Profile } from "@/features/profiles/types/profile";
import type { Route } from "@/app/navigation/routes";
import { Brand } from "@/shared/components/brand";
import { ProfilePortrait } from "@/features/profiles/components/profile-portrait";
import { useCopy } from "@/features/settings/hooks/use-locales";

const navigation = [
  ["home", House, "Inicio", "Home", "Início"],
  ["search", Search, "Buscar", "Search", "Buscar"],
  ["movies", Film, "Películas", "Movies", "Filmes"],
  ["series", Tv, "Series", "Series", "Séries"],
  ["favorites", Heart, "Mi lista", "My list", "Minha lista"],
] as const;

const itemClass =
  "flex min-h-[2.35rem] cursor-pointer items-center gap-[.35rem] rounded-[.55rem] border border-transparent px-1 py-[.35rem] text-left text-[.8rem] font-semibold text-ui-muted hover:border-ui-line hover:bg-ui-selected hover:text-ui-ink aria-[current=page]:border-ui-line aria-[current=page]:bg-ui-selected aria-[current=page]:text-ui-ink min-[721px]:gap-[.6rem] min-[721px]:px-[.6rem] [&>svg]:shrink-0";

export function SideNavigation({
  section,
  select,
  profile,
  origin,
  switchProfile,
  openSettings,
}: {
  section: Route["name"];
  select: (tab: "home" | CatalogTab) => void;
  profile: Profile;
  origin: string;
  switchProfile: () => void;
  openSettings: () => void;
}) {
  const t = useCopy();
  return (
    <aside className="flex min-w-0 flex-col gap-7 overflow-y-auto border-r border-ui-line bg-linear-to-b from-ui-panel to-ui-background px-2 pt-[1.35rem] pb-4 min-[721px]:px-3 [&>img]:self-center">
      <Brand />
      <nav
        className="grid gap-[.3rem]"
        aria-label={t("Menú principal", "Main menu", "Menu principal")}
      >
        {navigation.map(([name, Icon, es, en, pt]) => (
          <button
            className={itemClass}
            key={name}
            data-focus={`nav:${name}`}
            aria-current={name === section ? "page" : undefined}
            onClick={() => select(name)}
          >
            <Icon size={22} aria-hidden="true" />
            {t(es, en, pt)}
          </button>
        ))}
      </nav>
      <div className="grid gap-[.3rem] mt-auto">
        <button
          className={`${itemClass} bg-ui-control`}
          data-focus="profile-switch"
          onClick={switchProfile}
        >
          <ProfilePortrait
            profile={profile}
            origin={origin}
            className="size-8 shrink-0 rounded-full text-xs"
          />
          <span className="min-w-0">
            <span className="block truncate">{profile.name}</span>
            <span className="block text-[.62rem] font-normal text-ui-muted">
              {t("Cambiar perfil", "Switch profile", "Trocar perfil")}
            </span>
          </span>
        </button>
        <button
          className={itemClass}
          data-focus="nav:settings"
          aria-current={section === "settings" ? "page" : undefined}
          onClick={openSettings}
        >
          <Settings2 size={21} aria-hidden="true" />{" "}
          {t("Configuración", "Settings", "Configurações")}
        </button>
      </div>
    </aside>
  );
}
