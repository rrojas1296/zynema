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
    <div className="px-[var(--tv-gutter)] pt-[1.5rem] pb-10">
      <header className="mb-7 grid max-w-[42rem] gap-3">
        <h1 className="tv-page-heading wrap-anywhere">{t(...catalogLabels[tab])}</h1>
        <p className="text-[.83rem] text-ui-muted">{t(...catalogDescriptions[tab])}</p>
      </header>
      <CatalogResults
        key={`${tab}:${page}:${term}`}
        {...{ tab, api, profile, page, term, open, update }}
      />
    </div>
  );
}
