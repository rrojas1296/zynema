import { useCatalogScope } from "@/features/catalog/hooks/use-catalog-scope";
import { SearchContent } from "../components/search-content";

export function SearchScreen() {
  const scope = useCatalogScope();
  // Do not retain search text, filters or history UI when the active scope changes.
  return <SearchContent key={JSON.stringify([scope.serverId, scope.profileId])} />;
}
