import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { BrowseFrame } from "@/features/catalog/components/browse-frame";
import { BrowseResults } from "@/features/catalog/components/browse-results";
import { BrowseSearch } from "@/features/catalog/components/browse-search";
import { BrowseToolbar } from "@/features/catalog/components/browse-toolbar";
import { useFetchFavorites } from "@/features/catalog/hooks/use-catalog";
import { useMetadataLocale } from "@/features/catalog/hooks/use-metadata-locale";
import { useDebounce } from "@/hooks/use-debounce";
import { useAuthStore } from "@/stores/auth-store";

export function FavoritesPage() {
  const { t } = useTranslation();
  const profileId = useAuthStore((state) => state.profileId) ?? "";
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const delayedQ = useDebounce(q);
  const favorites = useFetchFavorites(profileId, useMetadataLocale(), page, delayedQ);
  const reset = () => {
    setQ("");
    setPage(1);
  };
  return (
    <BrowseFrame
      cinematic
      media={favorites.data?.data.items[0]}
      title={t("nav.favorites")}
      description={t("browseUi.listDescription", {
        defaultValue: "The movies and series you saved, together in one place.",
      })}
    >
      <BrowseToolbar>
        <BrowseSearch
          value={q}
          onChange={(value) => {
            setQ(value);
            setPage(1);
          }}
        />
      </BrowseToolbar>
      {profileId ? (
        <BrowseResults
          data={favorites.data?.data}
          error={favorites.error}
          pending={favorites.isPending}
          fetching={favorites.isFetching}
          updating={q !== delayedQ}
          page={page}
          onPageChange={setPage}
          onRetry={() => void favorites.refetch()}
          onReset={q ? reset : undefined}
          favorites
        />
      ) : (
        <div className="space-y-4 py-10">
          <p className="text-sm text-muted-foreground">
            {t("browseUi.chooseProfileHelp", {
              defaultValue: "Choose a profile to see its saved titles.",
            })}
          </p>
          <Button asChild variant="outline" size="sm">
            <Link to="/profiles">
              {t("browseUi.chooseProfile", { defaultValue: "Choose a profile" })}
            </Link>
          </Button>
        </div>
      )}
    </BrowseFrame>
  );
}
