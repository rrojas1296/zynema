import { useId, useState, type ReactNode } from "react";
import { ArrowDownWideNarrow, CalendarDays, Check, Shapes, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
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
import { cn } from "@/lib/utils";

function FilterField({
  id,
  label,
  icon: Icon,
  selected,
  className,
  children,
}: {
  id: string;
  label: string;
  icon?: LucideIcon;
  selected?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("min-w-0 space-y-2", className)}>
      <label
        htmlFor={id}
        className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-medium text-muted-foreground"
      >
        {Icon ? <Icon aria-hidden="true" className="size-3.5 shrink-0" /> : null}
        {label}
        {selected ? <Check aria-hidden="true" className="size-3.5 shrink-0 text-emphasis" /> : null}
      </label>
      {children}
    </div>
  );
}

function filterControl(panel: boolean, selected: boolean) {
  return cn(
    "w-full",
    panel ? "h-11 rounded-full hover:bg-accent" : "h-9",
    panel && selected && "surface-selected border-emphasis",
  );
}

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
  const [years] = useState(() => {
    const currentYear = new Date().getFullYear();
    return Array.from({ length: 51 }, (_, index) => String(currentYear - index));
  });
  const q = useDebounce(search);
  const genres = useFetchGenres(locale);
  const result = useFetchCatalog({
    locale,
    q,
    type: type ?? filter,
    page,
    genre: genre || undefined,
    sort,
    year: year ? Number(year) : undefined,
  });
  const active = Boolean(search || genre || year || (!type && filter) || sort !== "recent");
  const filterPanel = Boolean(type);
  const filterCount = Number(Boolean(genre)) + Number(Boolean(year)) + Number(sort !== "recent");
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
      <BrowseToolbar
        catalogFilters={
          filterPanel ? { count: filterCount, canReset: active, onReset: reset } : undefined
        }
      >
        <BrowseSearch
          inFilterPanel={filterPanel}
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
        <FilterField
          id={`${id}-genre`}
          label={t("nav.genres")}
          icon={filterPanel ? Shapes : undefined}
          selected={filterPanel && Boolean(genre)}
          className={filterPanel ? undefined : "xl:flex-1"}
        >
          <SelectField
            id={`${id}-genre`}
            className={filterControl(filterPanel, Boolean(genre))}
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
        </FilterField>
        <FilterField
          id={`${id}-year`}
          label={t("catalog.year")}
          icon={filterPanel ? CalendarDays : undefined}
          selected={filterPanel && Boolean(year)}
          className={filterPanel ? undefined : "xl:w-36 xl:shrink-0"}
        >
          <SelectField
            id={`${id}-year`}
            className={filterControl(filterPanel, Boolean(year))}
            value={year}
            onValueChange={(value) => {
              setYear(value);
              setPage(1);
            }}
          >
            <SelectItem value={EMPTY_SELECT_VALUE}>
              {t("browseUi.anyYear", { defaultValue: "Any year" })}
            </SelectItem>
            {years.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectField>
        </FilterField>
        <FilterField
          id={`${id}-sort`}
          label={t("catalog.sort")}
          icon={filterPanel ? ArrowDownWideNarrow : undefined}
          selected={filterPanel && sort !== "recent"}
          className={filterPanel ? "col-span-2 lg:col-span-1" : "xl:flex-1"}
        >
          <SelectField
            id={`${id}-sort`}
            className={filterControl(filterPanel, sort !== "recent")}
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
        </FilterField>
        {!filterPanel ? (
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
        ) : null}
      </BrowseToolbar>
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
        updating={search !== q}
        page={page}
        onPageChange={setPage}
        onRetry={() => void result.refetch()}
        onReset={active ? reset : undefined}
        lockPagingWhileFetching
      />
    </BrowseFrame>
  );
}
