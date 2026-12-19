import { View } from "react-native";
import { FeaturedCarousel } from "@/features/home/components/featured-carousel";
import { useCatalog } from "../hooks/use-catalog";
import { useCatalogTranslation } from "../i18n";
import type { CatalogFilters as Filters, MediaType } from "../types/catalog.types";
import { CatalogFilters } from "./catalog-filters";
import { CatalogSectionHeading } from "./catalog-heading";
import { CatalogHeaderContent, CatalogMasthead } from "./catalog-page-header";

export function BrowseCatalogHeader({
  type,
  enabled,
  filters,
  filtered,
  onChange,
  onClear,
}: {
  type: MediaType;
  enabled: boolean;
  filters: Filters;
  filtered: boolean;
  onChange: (filters: Filters) => void;
  onClear: () => void;
}) {
  const { t } = useCatalogTranslation();
  const isMovie = type === "MOVIE";
  const title = t(isMovie ? "movies" : "shows");
  // Read the first unfiltered page from the same query cache so filters don't replace the cover.
  const { data } = useCatalog({ type, sort: "recent" }, false);
  const featured = enabled
    ? (data?.pages[0]?.items.filter(({ poster, backdrop }) => poster || backdrop).slice(0, 4) ?? [])
    : [];
  return (
    <View>
      {featured.length ? (
        <FeaturedCarousel items={featured} title={title} label={t("catalogCover")} compact />
      ) : (
        <CatalogMasthead title={title} description={t(isMovie ? "moviesPrompt" : "showsPrompt")} />
      )}
      {enabled ? (
        <CatalogHeaderContent>
          <CatalogFilters
            value={filters}
            onChange={onChange}
            onClear={filtered ? onClear : undefined}
          />
          <CatalogSectionHeading
            title={t(filtered ? "searchResults" : isMovie ? "allMovies" : "allShows")}
          />
        </CatalogHeaderContent>
      ) : null}
    </View>
  );
}
