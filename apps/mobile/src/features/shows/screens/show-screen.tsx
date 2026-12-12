import { MediaDetailScreen } from "@/features/catalog/screens/media-detail-screen";
import { useCatalogScope } from "@/features/catalog/hooks/use-catalog-scope";

export function ShowScreen() {
  const scope = useCatalogScope();
  return (
    <MediaDetailScreen key={JSON.stringify([scope.serverId, scope.profileId])} type="SERIES" />
  );
}
