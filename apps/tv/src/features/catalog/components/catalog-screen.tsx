import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Profile } from "@/features/profiles/types/profile";
import type { CatalogTab, OpenTitle } from "@/features/catalog/types/catalog";
import { catalogLabels, catalogDescriptions } from "@/features/catalog/constants/catalog-copy";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { CatalogResults } from "@/features/catalog/components/catalog-results";

export function CatalogScreen({
  tab,
  api,
  profile,
  open,
  page,
  term,
  update,
}: {
  tab: CatalogTab;
  api: AuthenticatedClient;
  profile: Profile;
  open: OpenTitle;
  page: number;
  term: string;
  update: (page: number, term: string) => void;
}) {
  const t = useCopy();
  return (
    <div className="px-[clamp(1.25rem,4vw,3.7rem)] py-[2.15rem]">
      <header className="mb-5 grid gap-2 border-b border-ui-line pb-5">
        <span className="block text-[.61rem] font-bold tracking-[.2em] text-ui-accent uppercase">
          {t("Biblioteca Zynema", "Zynema library", "Biblioteca Zynema")}
        </span>
        <h1 className="text-[clamp(2.3rem,5.25vw,5rem)] leading-[.98] font-bold tracking-[-.06em] wrap-anywhere">
          {t(...catalogLabels[tab])}
        </h1>
        <p className="text-[.83rem] text-ui-muted">{t(...catalogDescriptions[tab])}</p>
      </header>
      <CatalogResults
        key={`${tab}:${page}:${term}`}
        {...{ tab, api, profile, page, term, open, update }}
      />
    </div>
  );
}
