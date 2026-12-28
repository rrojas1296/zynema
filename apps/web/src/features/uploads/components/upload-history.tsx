import { useState } from "react";
import { useSearchParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { FileVideo, History, RotateCw, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectItem } from "@/components/ui/select";
import { Feedback } from "@/components/shared/feedback";
import { Pagination } from "@/components/shared/pagination";
import { EMPTY_SELECT_VALUE, SelectField } from "@/components/shared/select-field";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { api } from "@/lib/axios";
import { useDebounce } from "@/hooks/use-debounce";
import { useAuthStore } from "@/stores/auth-store";
import { useConnectionStore } from "@/stores/connection-store";
import type { HttpResponse } from "@/types/http.types";
import type { UploadSnapshot, UploadStatus } from "../types";
import { uploadManager } from "../upload-store";
import { UploadStatusBadge } from "./upload-display";
import { formatUploadSize } from "../utils/format-upload-size";

const statuses = ["UPLOADING", "QUEUED", "PROCESSING", "READY", "ERROR", "CANCELLED"] as const;
const kinds = ["movie", "episode"] as const;
const modes = ["local", "multipart"] as const;
const pageSizes = ["10", "20", "50"] as const;

type Row = Pick<UploadSnapshot, "id" | "originalName" | "kind" | "status" | "mode" | "size" | "createdAt" | "error">;
type HistoryPage = { items: Row[]; total: number; page: number; pages: number; pageSize: number };

function selection<T extends string>(choices: readonly T[], value: string | null) {
  return choices.find((choice) => choice === value);
}

export function UploadHistory({ onManage }: { onManage: () => void }) {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [managing, setManaging] = useState<string>();
  const [manageError, setManageError] = useState<unknown>();
  const account = useAuthStore((state) => state.session?.account.id);
  const server = useConnectionStore((state) => state.url);
  const identity = useConnectionStore((state) => state.identity);
  const search = (params.get("q") ?? "").slice(0, 255);
  const q = useDebounce(search.trim(), 300);
  const status = selection(statuses, params.get("status"));
  const kind = selection(kinds, params.get("kind"));
  const mode = selection(modes, params.get("mode"));
  const pageSize = selection(pageSizes, params.get("pageSize")) ?? "20";
  const pageInput = Number(params.get("page"));
  const page = Number.isSafeInteger(pageInput) && pageInput >= 1 && pageInput <= 10_000 ? pageInput : 1;
  const filters = { q, status, kind, mode, page, pageSize };
  const query = useQuery({
    queryKey: ["admin", "upload-history", server, identity, account, filters],
    enabled: Boolean(account) && q === search.trim(),
    queryFn: async ({ signal }) => (await api.get<HttpResponse<HistoryPage>>("/uploads/history", {
      params: filters, signal,
    })).data.data,
    staleTime: 5_000,
    refetchInterval: 15_000,
  });
  const data = query.data;
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium", timeStyle: "short" });
  const hasFilters = Boolean(search || status || kind || mode);
  const update = (key: string, value: string) => {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value);
      else next.delete(key);
      if (key !== "page") next.delete("page");
      return next;
    }, { replace: key !== "page" });
  };
  const reset = () => setParams((previous) => {
    const next = new URLSearchParams(previous);
    for (const key of ["q", "status", "kind", "mode", "page"]) next.delete(key);
    return next;
  }, { replace: true });
  const manage = async (id: string) => {
    setManaging(id);
    setManageError(undefined);
    try {
      if (await uploadManager.track(id)) onManage();
      else void query.refetch();
    } catch (error) {
      setManageError(error);
    } finally {
      setManaging(undefined);
    }
  };
  const selectable = (state: UploadStatus) => state !== "READY" && state !== "CANCELLED";
  return (
    <section className="space-y-4" aria-labelledby="upload-history-title">
      <div className="surface-panel space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
              <History className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h2 id="upload-history-title" className="font-semibold">{t("uploadQueue.historyTab")}</h2>
              <p className="text-sm text-muted-foreground">{t("uploadQueue.historyHelp")}</p>
            </div>
          </div>
          <Button type="button" size="icon" variant="outline" aria-label={t("uploadQueue.refresh")}
            disabled={query.isFetching || search.trim() !== q} onClick={() => void query.refetch()}>
            <RotateCw aria-hidden="true" className={query.isFetching ? "motion-safe:animate-spin" : undefined} />
          </Button>
        </div>
        <search className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(14rem,2fr)_repeat(3,minmax(8rem,1fr))]">
          <Input type="search" aria-label={t("uploadQueue.historySearch")} placeholder={t("uploadQueue.historySearch")}
            value={search} maxLength={255} onChange={(event) => update("q", event.target.value)} />
          <SelectField aria-label={t("uploadQueue.status")} value={status ?? ""} className="w-full"
            onValueChange={(value) => update("status", value)}>
            <SelectItem value={EMPTY_SELECT_VALUE}>{t("uploadQueue.allStatuses")}</SelectItem>
            {statuses.map((value) => <SelectItem key={value} value={value}>{t(`uploadQueue.${value}`)}</SelectItem>)}
          </SelectField>
          <SelectField aria-label={t("uploadQueue.kind")} value={kind ?? ""} className="w-full"
            onValueChange={(value) => update("kind", value)}>
            <SelectItem value={EMPTY_SELECT_VALUE}>{t("uploadQueue.allKinds")}</SelectItem>
            {kinds.map((value) => <SelectItem key={value} value={value}>{t(`uploadQueue.${value}`)}</SelectItem>)}
          </SelectField>
          <SelectField aria-label={t("uploadQueue.mode")} value={mode ?? ""} className="w-full"
            onValueChange={(value) => update("mode", value)}>
            <SelectItem value={EMPTY_SELECT_VALUE}>{t("uploadQueue.allModes")}</SelectItem>
            {modes.map((value) => <SelectItem key={value} value={value}>{t(`uploadQueue.${value}`)}</SelectItem>)}
          </SelectField>
        </search>
        {hasFilters ? (
          <Button type="button" variant="ghost" size="sm" onClick={reset}>
            <SlidersHorizontal aria-hidden="true" />{t("uploadQueue.resetFilters")}
          </Button>
        ) : null}
      </div>
      <Feedback error={manageError} />
      <AdminQueryState query={query} empty={!data?.items.length && !query.isFetching}
        emptyDescription={t(hasFilters ? "uploadQueue.noMatches" : "uploadQueue.emptyHelp")} />
      {data?.items.length ? (
        <div className="surface-panel overflow-hidden rounded-xl border border-border bg-card">
          <div className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            role="region" aria-labelledby="upload-history-caption" tabIndex={0}>
            <table className="w-full min-w-[40rem] text-left text-sm">
              <caption id="upload-history-caption" className="sr-only">{t("uploadQueue.historyTab")}</caption>
              <thead className="border-b border-border bg-muted/55 text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3.5 font-medium sm:px-5">{t("uploadQueue.file")}</th>
                  <th scope="col" className="px-3 py-3.5 font-medium">{t("uploadQueue.status")}</th>
                  <th scope="col" className="px-3 py-3.5 font-medium">{t("uploadQueue.size")}</th>
                  <th scope="col" className="px-3 py-3.5 font-medium">{t("uploadQueue.created")}</th>
                  <th scope="col" className="px-4 py-3.5 text-right font-medium sm:px-5">{t("uploadQueue.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/30">
                    <th scope="row" className="max-w-80 px-4 py-3.5 font-medium sm:px-5">
                      <div className="flex items-start gap-2.5">
                        <FileVideo className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <div className="min-w-0">
                          <div className="break-all" title={item.originalName}>{item.originalName || item.id}</div>
                          <div className="mt-0.5 text-xs font-normal text-muted-foreground">
                            {t(`uploadQueue.${item.kind}`)} · {t(`uploadQueue.${item.mode}`)}
                          </div>
                        </div>
                      </div>
                    </th>
                    <td className="px-3 py-3.5"><UploadStatusBadge status={item.status} /></td>
                    <td className="whitespace-nowrap px-3 py-3.5 tabular-nums">{formatUploadSize(Number(item.size), i18n.language)}</td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-muted-foreground">
                      <time dateTime={item.createdAt}>{date.format(new Date(item.createdAt))}</time>
                    </td>
                    <td className="px-4 py-3.5 text-right sm:px-5">
                      {selectable(item.status) ? (
                        <Button type="button" variant="outline" size="sm" disabled={Boolean(managing)}
                          aria-label={`${t("uploadQueue.manage")}: ${item.originalName || item.id}`}
                          onClick={() => void manage(item.id)}>
                          {t("uploadQueue.manage")}
                        </Button>
                      ) : <span aria-hidden="true" className="text-muted-foreground">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-5">
            <p className="text-sm tabular-nums text-muted-foreground" role="status">
              {t("uploadQueue.historyRange", {
                from: (data.page - 1) * data.pageSize + 1,
                to: (data.page - 1) * data.pageSize + data.items.length,
                total: data.total,
              })}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label htmlFor="upload-page-size" className="text-xs text-muted-foreground">{t("uploadQueue.pageSize")}</label>
                <SelectField id="upload-page-size" value={pageSize} onValueChange={(value) => update("pageSize", value)}>
                  {pageSizes.map((size) => <SelectItem key={size} value={size}>{size}</SelectItem>)}
                </SelectField>
              </div>
              <Pagination page={data.page} pages={Math.min(10_000, data.pages)}
                change={(value) => update("page", value === 1 ? "" : String(value))} />
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
