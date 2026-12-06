import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Check } from "lucide-react";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { AdminSearchField } from "@/features/admin/components/admin-search-field";
import { Button } from "@/components/ui/button";
import { useMetadataLocale } from "@/features/catalog/hooks/use-metadata-locale";
import type { MediaType } from "@/features/catalog/types/catalog.types";
import { useSearchTmdb } from "@/features/imports/hooks/use-imports";
import type { TmdbMatch } from "@/features/imports/services/import-services";
import { useDebounce } from "@/hooks/use-debounce";

export function TmdbMatches({
  type,
  initial,
  match,
  choose,
}: {
  type: MediaType;
  initial: string;
  match?: Pick<TmdbMatch, "id">;
  choose: (item: TmdbMatch) => void;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState(initial);
  const [page, setPage] = useState(1);
  const q = useDebounce(search);
  const matches = useSearchTmdb(type, useMetadataLocale(), q, page, true);
  const data = matches.data?.data;
  return (
    <div className="grid gap-3">
      <AdminSearchField
        value={search}
        label={t("imports.tmdb")}
        onValueChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
      />
      {q.trim().length < 2 ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("adminUi.ingestMetadataSearch", {
            defaultValue:
              "Enter at least two characters to search TMDB, then select a match below.",
          })}
        </p>
      ) : (
        <AdminQueryState
          query={matches}
          empty={data?.items.length === 0}
          emptyDescription={t("adminUi.ingestNoMetadata", {
            defaultValue: "No TMDB matches. Try another title or enter metadata manually.",
          })}
        />
      )}
      {matches.isFetching && !matches.isPending ? (
        <p role="status" className="text-xs text-muted-foreground">
          {t("common.loading")}
        </p>
      ) : null}
      <ul
        aria-label={t("imports.tmdb")}
        className="max-h-64 divide-y divide-border overflow-auto overscroll-contain"
      >
        {data?.items.map((item) => (
          <li key={item.id} className="flex min-w-0 items-center gap-2 py-2">
            {item.poster ? (
              <img
                src={item.poster}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                className="aspect-[2/3] w-8 rounded-sm object-cover"
              />
            ) : null}
            <Button
              type="button"
              size="sm"
              variant={match?.id === item.id ? "default" : "ghost"}
              className="h-10 min-w-0 flex-1 justify-start"
              onClick={() => choose(item)}
              aria-pressed={match?.id === item.id}
            >
              {match?.id === item.id ? (
                <Check className="size-4 shrink-0" aria-hidden="true" />
              ) : null}
              <span className="truncate">
                {item.title}
                {item.year ? ` (${item.year})` : ""}
              </span>
            </Button>
          </li>
        ))}
      </ul>
      {data && data.totalPages > 1 ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            {t("common.previous")}
          </Button>
          <span className="text-xs text-muted-foreground tabular-nums">
            {t("adminUi.ingestPage", {
              defaultValue: "Page {{page}} of {{pages}}",
              page,
              pages: Math.min(data.totalPages, 500),
            })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= Math.min(data.totalPages, 500)}
            onClick={() => setPage(page + 1)}
          >
            {t("common.next")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
