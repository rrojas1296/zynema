import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { AdminSearchField } from "@/features/admin/components/admin-search-field";
import { useTranslation } from "react-i18next";
import { Feedback } from "@/components/shared/feedback";
import { Pagination } from "@/components/shared/pagination";
import { Button } from "@/components/ui/button";
import { EMPTY_SELECT_VALUE, SelectField } from "@/components/shared/select-field";
import { SelectItem } from "@/components/ui/select";
import { useFetchTrash, useRestoreResource } from "@/features/admin/hooks/use-operations";
import type { TrashKind } from "@/features/admin/services/operations-services";
import { useDebounce } from "@/hooks/use-debounce";

export function AdminTrashPage() {
  const { t, i18n } = useTranslation();
  const [kind, setKind] = useState<TrashKind>("media");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("");
  const data = useFetchTrash(
    kind,
    useDebounce(search),
    page,
    filter
      ? { [kind === "media" ? "mediaType" : kind === "users" ? "role" : "storageType"]: filter }
      : {},
  );
  const restore = useRestoreResource();
  return (
    <section className="min-w-0 space-y-8">
      <AdminPageHeader
        title={t("nav.trash")}
        description={t("adminUi.systemTrashDescription", {
          defaultValue: "Find deleted resources and restore them to their original section.",
        })}
      />
      <AdminSection
        title={t("adminUi.systemDeletedResources", { defaultValue: "Deleted resources" })}
      >
        <div className="flex flex-wrap gap-2">
          <AdminSearchField
            value={search}
            label={t("common.search")}
            onValueChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
          />
          <SelectField
            className="w-auto"
            value={kind}
            aria-label={t("catalog.type")}
            onValueChange={(value) => {
              if (value === "media" || value === "users" || value === "storage") {
                setKind(value);
                setFilter("");
                setPage(1);
              }
            }}
          >
            <SelectItem value="media">
              {t("nav.movies")} / {t("nav.series")}
            </SelectItem>
            <SelectItem value="users">{t("nav.users")}</SelectItem>
            <SelectItem value="storage">{t("nav.storage")}</SelectItem>
          </SelectField>
          <SelectField
            className="w-auto"
            aria-label={t("operations.filter")}
            value={filter}
            onValueChange={(value) => {
              setFilter(value);
              setPage(1);
            }}
          >
            <SelectItem value={EMPTY_SELECT_VALUE}>{t("catalog.all")}</SelectItem>
            {(kind === "media"
              ? [
                  ["MOVIE", t("nav.movies")],
                  ["SERIES", t("nav.series")],
                ]
              : kind === "users"
                ? [
                    ["ADMIN", "ADMIN"],
                    ["USER", "USER"],
                  ]
                : [
                    ["LOCAL", "Local"],
                    ["AMAZON_S3", "Amazon S3"],
                    ["BACKBLAZE_B2", "Backblaze B2"],
                  ]
            ).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectField>
        </div>
        <Feedback error={restore.error} />
        {restore.isSuccess ? (
          <p role="status" className="text-sm text-success">
            {t("adminUi.systemRestoreSuccess", { defaultValue: "Resource restored." })}
          </p>
        ) : null}
        <AdminQueryState
          query={data}
          empty={data.data?.data.items.length === 0}
          emptyDescription={t("adminUi.systemTrashEmpty", {
            defaultValue:
              "No deleted resources match these filters. Try another resource type or clear the search.",
          })}
        />
        {!data.isPending && !data.isError ? (
          <ul className="divide-y divide-border">
            {data.data?.data.items.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm"
              >
                <div className="min-w-0 flex-1 basis-48">
                  <p className="break-all font-medium">{item.name}</p>
                  {item.deletedAt ? (
                    <p className="mt-1 text-muted-foreground">
                      {t("adminUi.systemDeletedAt", { defaultValue: "Deleted" })}{" "}
                      <time className="tabular-nums" dateTime={item.deletedAt}>
                        {new Date(item.deletedAt).toLocaleString(i18n.language)}
                      </time>
                    </p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={restore.isPending}
                  aria-label={t("adminUi.systemRestoreNamed", {
                    defaultValue: "Restore {{name}}",
                    name: item.name,
                  })}
                  onClick={() => restore.mutate({ kind, id: item.id })}
                >
                  {restore.isPending &&
                  restore.variables?.id === item.id &&
                  restore.variables.kind === kind ? (
                    <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
                  ) : null}
                  {restore.isPending &&
                  restore.variables?.id === item.id &&
                  restore.variables.kind === kind
                    ? t("common.loading")
                    : t("operations.restore")}
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
        <Pagination page={page} pages={data.data?.data.totalPages ?? 0} change={setPage} />
      </AdminSection>
    </section>
  );
}
