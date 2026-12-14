import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Link } from "expo-router";
import { ArrowUpRight } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";
import { Skeleton } from "@/components/ui/skeleton";
import { Text } from "@/components/ui/text";
import { useCatalog } from "../hooks/use-catalog";
import { useCatalogTranslation } from "../i18n";
import type { CatalogFilters as Filters, MediaType } from "../types/catalog.types";
import { mediaDetailsHref } from "../utils/media-navigation";
import { CatalogFilters } from "./catalog-filters";
import { CatalogHeading, CatalogSectionHeading } from "./catalog-heading";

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
  // Reuse this section's unfiltered page so changing filters doesn't swap the cover.
  const { data, isLoading } = useCatalog({ type, sort: "recent" }, false);
  const featured = enabled ? data?.pages[0]?.items.find((item) => item.backdrop) : undefined;

  return (
    <View className="gap-4 px-1.5 pb-3 pt-3">
      <CatalogHeading
        title={t(isMovie ? "movies" : "shows")}
        description={t(isMovie ? "moviesPrompt" : "showsPrompt")}
      />
      {featured?.backdrop ? (
        <Link href={mediaDetailsHref(featured)} asChild>
          <Pressable
            accessibilityLabel={`${t("details")}: ${featured.title}`}
            className="min-h-36 justify-end overflow-hidden rounded-2xl bg-card p-4 active:opacity-90 sm:min-h-44"
          >
            <Image
              source={featured.backdrop}
              recyclingKey={featured.backdrop}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              cachePolicy="memory-disk"
              accessible={false}
            />
            <LinearGradient
              colors={["#0b0b0b18", "#0b0b0be8", "#0b0b0b"]}
              locations={[0, 0.72, 1]}
              style={StyleSheet.absoluteFill}
              aria-hidden
            />
            <View className="flex-row items-end justify-between gap-3">
              <View className="flex-1 gap-1">
                <Text className="text-xs font-semibold uppercase tracking-widest text-white/80">
                  {t("catalogCover")}
                </Text>
                <Text numberOfLines={2} className="text-xl font-bold text-white">
                  {featured.title}
                </Text>
                {featured.year ? (
                  <Text className="text-sm text-white/80">{featured.year}</Text>
                ) : null}
              </View>
              <View
                aria-hidden
                className="h-10 w-10 items-center justify-center rounded-full bg-white"
              >
                <ArrowUpRight size={19} color="#141414" />
              </View>
            </View>
          </Pressable>
        </Link>
      ) : enabled && isLoading ? (
        <View aria-hidden>
          <Skeleton className="h-36 rounded-2xl sm:h-44" />
        </View>
      ) : null}
      {enabled ? (
        <>
          <CatalogFilters
            value={filters}
            onChange={onChange}
            onClear={filtered ? onClear : undefined}
          />
          <CatalogSectionHeading
            title={t(filtered ? "searchResults" : isMovie ? "allMovies" : "allShows")}
          />
        </>
      ) : null}
    </View>
  );
}
