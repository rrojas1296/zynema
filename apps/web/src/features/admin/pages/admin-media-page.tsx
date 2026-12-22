import {
  Film,
  Plus,
  ArrowUpRight,
  Upload,
  FolderInput,
  History,
  MoreHorizontal,
  Pencil,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { AdminSearchField } from "@/features/admin/components/admin-search-field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { SelectField, EMPTY_SELECT_VALUE } from "@/components/shared/select-field";
import { SelectItem } from "@/components/ui/select";
import { Pagination } from "@/components/shared/pagination";
import { useFetchAdminMedia } from "@/features/admin/hooks/use-admin-data";
import { useDebounce } from "@/hooks/use-debounce";

export function AdminMediaPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const rawType = params.get("type");
  const type = rawType === "MOVIE" || rawType === "SERIES" ? rawType : undefined;
  const rawAvailability = params.get("availability");
  const availability =
    rawAvailability === "available" || rawAvailability === "unavailable"
      ? rawAvailability
      : undefined;
  const search = params.get("q") ?? "";
  const requestedPage = Number(params.get("page"));
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 10_000
      ? requestedPage
      : 1;
  const records = useFetchAdminMedia(useDebounce(search), page, type, availability);
  const data = records.data?.data;
  function filter(key: string, value: string) {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== "page") next.delete("page");
        return next;
      },
      { replace: true },
    );
  }
  return (
    <section className="space-y-6">
      <AdminPageHeader
        title={t("nav.media")}
        description={t("mediaAdmin.description")}
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/admin/media/imports">
                <History aria-hidden="true" />
                {t("mediaAdmin.history")}
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button>
                  <Plus aria-hidden="true" />
                  {t("mediaAdmin.add")}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link to="/admin/media/upload">
                    <Upload aria-hidden="true" />
                    {t("mediaAdmin.uploadLocal")}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/admin/media/import">
                    <FolderInput aria-hidden="true" />
                    {t("mediaAdmin.importStorage")}
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />
      <Tabs
        value={type ?? "all"}
        onValueChange={(value) => filter("type", value === "all" ? "" : value)}
        className="space-y-4"
      >
        <TabsList aria-label={t("catalog.type")}>
          <TabsTrigger value="all">{t("catalog.all")}</TabsTrigger>
          <TabsTrigger value="MOVIE">{t("nav.movies")}</TabsTrigger>
          <TabsTrigger value="SERIES">{t("nav.series")}</TabsTrigger>
        </TabsList>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <AdminSearchField
            value={search}
            label={t("mediaAdmin.search")}
            onValueChange={(value) => filter("q", value)}
          />
          <SelectField
            className="w-full sm:w-52"
            aria-label={t("mediaAdmin.availability")}
            value={availability ?? ""}
            onValueChange={(value) => filter("availability", value)}
          >
            <SelectItem value={EMPTY_SELECT_VALUE}>{t("mediaAdmin.anyAvailability")}</SelectItem>
            <SelectItem value="available">{t("mediaAdmin.available")}</SelectItem>
            <SelectItem value="unavailable">{t("mediaAdmin.unavailable")}</SelectItem>
          </SelectField>
        </div>
        {search || type || availability || params.has("visibility") || params.has("page") ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              setParams(
                (previous) => {
                  const next = new URLSearchParams(previous);
                  ["q", "type", "availability", "visibility", "page"].forEach((key) =>
                    next.delete(key),
                  );
                  return next;
                },
                { replace: true },
              )
            }
          >
            {t("adminUi.mediaResetFilters", { defaultValue: "Reset filters" })}
          </Button>
        ) : null}
        <TabsContent value={type ?? "all"}>
          <AdminQueryState query={records} />
          {records.isFetching && !records.isPending ? (
            <p role="status" className="mb-3 text-sm text-muted-foreground">
              {t("adminUi.mediaUpdating", { defaultValue: "Updating media…" })}
            </p>
          ) : null}
          <div className="surface-panel overflow-hidden rounded-xl border border-border bg-card">
            {!records.isPending && !records.isError && data?.items.length === 0 ? (
              <div className="grid justify-items-center gap-3 px-5 py-16 text-center">
                <Film className="size-8 text-muted-foreground" aria-hidden="true" />
                <h2 className="text-lg font-medium">{t("common.empty")}</h2>
                <p className="max-w-sm text-sm text-muted-foreground">
                  {t("mediaAdmin.emptyHelp")}
                </p>
                <Button asChild variant="outline">
                  <Link to="/admin/media/upload">{t("mediaAdmin.uploadLocal")}</Link>
                </Button>
              </div>
            ) : null}
            {data?.items.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-160 text-left text-sm">
                  <thead className="border-b bg-accent/40 text-xs font-medium text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-5 py-3">
                        {t("catalog.title")}
                      </th>
                      <th scope="col" className="px-4 py-3">
                        {t("catalog.type")}
                      </th>
                      <th scope="col" className="px-4 py-3">
                        {t("mediaAdmin.availability")}
                      </th>
                      <th scope="col" className="px-4 py-3">
                        {t("mediaAdmin.visibility")}
                      </th>
                      <th scope="col" className="px-4 py-3">
                        <span className="sr-only">{t("mediaAdmin.actions")}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.items.map((item) => (
                      <tr key={item.id} className="transition-colors hover:bg-accent/30">
                        <th scope="row" className="px-5 py-3 font-normal">
                          <Link
                            className="flex items-center gap-3 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            to={`/admin/media/${item.id}`}
                          >
                            <span className="grid h-14 w-10 shrink-0 place-items-center overflow-hidden rounded-sm bg-card">
                              {item.poster ? (
                                <img
                                  src={item.poster}
                                  alt=""
                                  className="size-full object-cover"
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <Film className="size-4 text-muted-foreground" aria-hidden="true" />
                              )}
                            </span>
                            <span className="min-w-0">
                              <span className="block max-w-80 truncate font-medium">
                                {item.originalTitle}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {item.year ?? "—"}
                              </span>
                            </span>
                          </Link>
                        </th>
                        <td className="px-4 py-3 text-muted-foreground">
                          {t(item.type === "MOVIE" ? "nav.movies" : "nav.series")}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs">
                            <span
                              className={`size-1.5 rounded-full ${item.available ? "bg-success" : "bg-muted-foreground"}`}
                            />
                            {t(item.available ? "mediaAdmin.available" : "mediaAdmin.unavailable")}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {t(item.enabled ? "status.ENABLED" : "status.DISABLED")}
                        </td>
                        <td className="px-4 py-3">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`${t("mediaAdmin.actions")}: ${item.originalTitle}`}
                              >
                                <MoreHorizontal aria-hidden="true" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem asChild>
                                <Link to={`/admin/media/${item.id}`}>
                                  <ArrowUpRight aria-hidden="true" />
                                  {t("catalog.details")}
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem asChild>
                                <Link to={`/admin/media/${item.id}/edit`}>
                                  <Pencil aria-hidden="true" />
                                  {t("common.edit")}
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem asChild>
                                <Link to={`/admin/media/upload?media=${item.id}&type=${item.type}`}>
                                  <Upload aria-hidden="true" />
                                  {t("mediaAdmin.uploadLocal")}
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem asChild>
                                <Link to={`/admin/media/import?media=${item.id}&type=${item.type}`}>
                                  <FolderInput aria-hidden="true" />
                                  {t("mediaAdmin.importStorage")}
                                </Link>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            {data ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3">
                <span className="text-xs tabular-nums text-muted-foreground">
                  {t("mediaAdmin.total", { count: data.total })}
                </span>
                <Pagination
                  page={page}
                  pages={data.totalPages}
                  change={(value) => filter("page", String(value))}
                />
              </div>
            ) : null}
          </div>
        </TabsContent>
      </Tabs>
    </section>
  );
}
