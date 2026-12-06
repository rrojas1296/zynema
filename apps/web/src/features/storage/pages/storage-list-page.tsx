import { useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { FolderOpen, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { AdminSearchField } from "@/features/admin/components/admin-search-field";
import { useFetchStorage } from "@/features/storage/hooks/use-storage";
import { useDebounce } from "@/hooks/use-debounce";

export function StorageListPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const storage = useFetchStorage(useDebounce(search), page);
  const data = storage.data?.data;
  return (
    <div className="space-y-8">
      <AdminPageHeader
        title={t("nav.storage")}
        description={t("adminUi.storageDescription", {
          defaultValue: "Manage storage locations and browse the files available to your library.",
        })}
        actions={
          <Button asChild>
            <Link to="/admin/storage/new">
              <Plus aria-hidden="true" />
              {t("storage.add")}
            </Link>
          </Button>
        }
      />
      <AdminSection title={t("adminUi.storageLocations", { defaultValue: "Storage locations" })}>
        <AdminSearchField
          value={search}
          label={t("storage.search")}
          onValueChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />
        <AdminQueryState
          query={storage}
          empty={data?.items.length === 0}
          emptyDescription={
            search
              ? t("adminUi.storageNoMatches", {
                  defaultValue:
                    "No storage locations match your search. Try another name or clear the search.",
                })
              : t("adminUi.storageEmpty", {
                  defaultValue: "Add a storage location to start browsing and importing files.",
                })
          }
        />
        {!storage.isPending && !storage.isError && data?.items.length ? (
          <ul
            className="divide-y divide-border border-y border-border"
            aria-busy={storage.isFetching}
          >
            {data.items.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <Link
                    to={`/admin/storage/${item.id}/explorer`}
                    className="block break-words font-medium underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {item.name}
                  </Link>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      {t(
                        item.type === "LOCAL"
                          ? "storage.local"
                          : item.type === "AMAZON_S3"
                            ? "storage.s3"
                            : "storage.b2",
                      )}
                    </span>
                    <span className="rounded-md border border-border px-2 py-0.5">
                      {t(item.enabled ? "status.ENABLED" : "status.DISABLED")}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link to={`/admin/storage/${item.id}/explorer`}>
                      <FolderOpen aria-hidden="true" />
                      {t("storage.browse")}
                      <span className="sr-only">: {item.name}</span>
                    </Link>
                  </Button>
                  <Button asChild variant="ghost" size="sm">
                    <Link to={`/admin/storage/${item.id}/edit`}>
                      {t("users.edit")}
                      <span className="sr-only">: {item.name}</span>
                    </Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        {data && !storage.isError && data.totalPages > 1 ? (
          <nav
            aria-label={t("adminUi.storagePagination", { defaultValue: "Storage pagination" })}
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-sm tabular-nums text-muted-foreground">
              {t("adminUi.storagePage", {
                defaultValue: "Page {{page}} of {{pages}}",
                page,
                pages: data.totalPages,
              })}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1 || storage.isFetching}
                onClick={() => setPage(page - 1)}
              >
                {t("common.previous")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= data.totalPages || storage.isFetching}
                onClick={() => setPage(page + 1)}
              >
                {t("common.next")}
              </Button>
            </div>
          </nav>
        ) : null}
      </AdminSection>
    </div>
  );
}
