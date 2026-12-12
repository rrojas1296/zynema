import { MediaDetailScreen } from "@/features/catalog/screens/media-detail-screen";
import { useCatalogScope } from "@/features/catalog/hooks/use-catalog-scope";

export function MovieScreen() {
  const scope = useCatalogScope();
  return <MediaDetailScreen key={JSON.stringify([scope.serverId, scope.profileId])} type="MOVIE" />;
}
