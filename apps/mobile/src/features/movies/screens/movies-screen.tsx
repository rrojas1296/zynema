import { useCatalogScope } from "@/features/catalog/hooks/use-catalog-scope";
import { BrowseScreen } from "@/features/catalog/screens/browse-screen";

export function MoviesScreen() {
  const scope = useCatalogScope();
  return <BrowseScreen key={JSON.stringify([scope.serverId, scope.profileId])} type="MOVIE" />;
}
