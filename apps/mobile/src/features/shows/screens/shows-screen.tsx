import { BrowseScreen } from "@/features/catalog/screens/browse-screen";
import { useCatalogScope } from "@/features/catalog/hooks/use-catalog-scope";

export function ShowsScreen() {
  const scope = useCatalogScope();
  return <BrowseScreen key={JSON.stringify([scope.serverId, scope.profileId])} type="SERIES" />;
}
