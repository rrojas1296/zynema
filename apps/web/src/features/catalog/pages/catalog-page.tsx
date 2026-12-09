import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EMPTY_SELECT_VALUE, SelectField } from "@/components/shared/select-field";
import { SelectItem } from "@/components/ui/select";
import { BrowseFrame } from "@/features/catalog/components/browse-frame";
import { BrowseResults } from "@/features/catalog/components/browse-results";
import { BrowseSearch } from "@/features/catalog/components/browse-search";
import { BrowseToolbar } from "@/features/catalog/components/browse-toolbar";
import { useFetchCatalog, useFetchGenres } from "@/features/catalog/hooks/use-catalog";
import { useMetadataLocale } from "@/features/catalog/hooks/use-metadata-locale";
import type { CatalogQuery, MediaType } from "@/features/catalog/types/catalog.types";
import { useDebounce } from "@/hooks/use-debounce";

export function CatalogPage({ type }: { type?: MediaType }) {
  const { t } = useTranslation();
  const id = useId();
  const locale = useMetadataLocale();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [genre, setGenre] = useState("");
  const [sort, setSort] = useState<CatalogQuery["sort"]>("recent");
  const [filter, setFilter] = useState<MediaType>();
  const [year, setYear] = useState("");
  const delayedYear = useDebounce(year);
  const q = useDebounce(search);
  const validYear = /^\d{4}$/.test(year) && Number(year) >= 1870 && Number(year) <= 2200;
  const invalidYear = year !== "" && !validYear;
  const genres = useFetchGenres(locale);
  const result = useFetchCatalog({
    locale,
    q,
    type: type ?? filter,
    page,
    genre: genre || undefined,
    sort,
    year:
      /^\d{4}$/.test(delayedYear) && Number(delayedYear) >= 1870 && Number(delayedYear) <= 2200
        ? Number(delayedYear)
        : undefined,
  });
  const active = Boolean(search || genre || year || (!type && filter) || sort !== "recent");
  const reset = () => {
    setSearch("");
    setGenre("");
    setYear("");
    setFilter(undefined);
    setSort("recent");
    setPage(1);
  };
  return (
    <BrowseFrame
      cinematic={Boolean(type)}
      media={type ? result.data?.data.items[0] : undefined}
      title={t(type === "MOVIE" ? "nav.movies" : type === "SERIES" ? "nav.series" : "nav.search")}
      description={t("browseUi.catalogDescription", {
        defaultValue: "Find your next watch. Search titles or narrow the selection below.",
      })}
    >
      <BrowseToolbar>
        <BrowseSearch
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />
        {!type ? (
          <div className="min-w-0 space-y-2 xl:flex-1">
            <label
              htmlFor={`${id}-type`}
              className="block text-xs font-medium text-muted-foreground"
            >
              {t("catalog.type")}
            </label>
            <SelectField
              id={`${id}-type`}
              value={filter ?? ""}
              className="h-9 w-full"
              onValueChange={(value) => {
                setFilter(value === "MOVIE" || value === "SERIES" ? value : undefined);
                setPage(1);
              }}
            >
              <SelectItem value={EMPTY_SELECT_VALUE}>{t("catalog.all")}</SelectItem>
              <SelectItem value="MOVIE">{t("nav.movies")}</SelectItem>
              <SelectItem value="SERIES">{t("nav.series")}</SelectItem>
            </SelectField>
          </div>
        ) : null}
        <div className="min-w-0 space-y-2 xl:flex-1">
          <label
            htmlFor={`${id}-genre`}
            className="block text-xs font-medium text-muted-foreground"
          >
            {t("nav.genres")}
          </label>
          <SelectField
            id={`${id}-genre`}
            className="h-9 w-full"
            value={genre}
            onValueChange={(value) => {
              setGenre(value);
              setPage(1);
            }}
          >
            <SelectItem value={EMPTY_SELECT_VALUE}>{t("catalog.all")}</SelectItem>
            {genres.data?.data.map((item) => (
              <SelectItem key={item.id} value={String(item.id)}>
                {item.name}
              </SelectItem>
            ))}
          </SelectField>
        </div>
        <div className="min-w-0 space-y-2 xl:w-24 xl:shrink-0">
          <label htmlFor={`${id}-year`} className="block text-xs font-medium text-muted-foreground">
            {t("catalog.year")}
          </label>
          <Input
            id={`${id}-year`}
            className="h-9 w-full"
            value={year}
            placeholder={t("browseUi.anyYear", { defaultValue: "Any year" })}
            maxLength={4}
            inputMode="numeric"
            aria-invalid={invalidYear}
            aria-describedby={invalidYear ? `${id}-year-help` : undefined}
            onChange={(event) => {
              setYear(event.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="min-w-0 space-y-2 xl:flex-1">
          <label htmlFor={`${id}-sort`} className="block text-xs font-medium text-muted-foreground">
            {t("catalog.sort")}
          </label>
          <SelectField
            id={`${id}-sort`}
            className="h-9 w-full"
            value={sort}
            onValueChange={(value) => {
              if (value === "recent" || value === "rating" || value === "title") setSort(value);
              setPage(1);
            }}
          >
            <SelectItem value="recent">{t("catalog.recent")}</SelectItem>
            <SelectItem value="rating">{t("catalog.rating")}</SelectItem>
            <SelectItem value="title">{t("catalog.title")}</SelectItem>
          </SelectField>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="col-span-2 h-9 justify-self-start xl:mt-6 xl:shrink-0"
          disabled={!active}
          onClick={reset}
        >
          {t("browseUi.resetAll", { defaultValue: "Reset search and filters" })}
        </Button>
      </BrowseToolbar>
      {invalidYear ? (
        <p id={`${id}-year-help`} className="text-sm text-muted-foreground">
          {t("browseUi.yearHelp", {
            defaultValue:
              "Enter a four-digit year from 1870 to 2200. Other values are not applied.",
          })}
        </p>
      ) : null}
      {genres.error ? (
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <p>
            {t("browseUi.genreError", {
              defaultValue: "Genres could not be loaded. You can still search titles.",
            })}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={genres.isFetching}
            onClick={() => void genres.refetch()}
          >
            {t("browseUi.retryGenres", { defaultValue: "Retry genres" })}
          </Button>
        </div>
      ) : null}
      <BrowseResults
        data={result.data?.data}
        error={result.error}
        pending={result.isPending}
        fetching={result.isFetching}
        updating={search !== q || year !== delayedYear}
        page={page}
        onPageChange={setPage}
        onRetry={() => void result.refetch()}
        onReset={active ? reset : undefined}
        lockPagingWhileFetching
      />
    </BrowseFrame>
  );
}
