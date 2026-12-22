import { Folder, FileVideo, ArrowUp, RefreshCw, ChevronRight, LoaderCircle } from "lucide-react";
import { useId, useState } from "react";
import { AdminSearchField } from "@/features/admin/components/admin-search-field";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { useTranslation } from "react-i18next";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  BrowseStorageRequest,
  StorageEntry,
  StoragePage,
} from "@/features/storage/types/storage.types";

interface Props {
  request: BrowseStorageRequest;
  update: (value: BrowseStorageRequest) => void;
  page?: StoragePage;
  loading: boolean;
  error: unknown;
  refresh: () => void;
  mkdir: (name: string) => void;
  mkdirPending?: boolean;
  mkdirError?: unknown;
  onSelect?: (path: string) => void;
  onFile?: (file: StorageEntry) => void;
  selected?: string[];
}

export function StorageExplorer({
  request,
  update,
  page,
  loading,
  error,
  refresh,
  mkdir,
  mkdirPending = false,
  mkdirError,
  onSelect,
  onFile,
  selected,
}: Props) {
  const { t, i18n } = useTranslation();
  const [name, setName] = useState("");
  const folderId = useId();
  const parts = request.path ? request.path.split("/") : [];
  const browse = (path: string) => update({ path, q: "" });

  return (
    <section aria-label={t("storage.browse")} className="grid min-w-0 gap-4 text-left">
      <nav
        aria-label={t("adminUi.storagePath", { defaultValue: "Folder path" })}
        className="surface-panel flex min-w-0 flex-wrap items-center gap-1 rounded-lg bg-card p-2 text-xs"
      >
        <Button type="button" size="sm" variant="ghost" onClick={() => browse("")}>
          {t("storage.base")}
        </Button>
        {parts.map((part, index) => {
          const path = parts.slice(0, index + 1).join("/");
          return (
            <Button
              key={path}
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => browse(path)}
              className="max-w-full min-w-0 sm:max-w-56"
              aria-current={index === parts.length - 1 ? "location" : undefined}
              title={part}
            >
              <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
              <span className="truncate">{part}</span>
            </Button>
          );
        })}
      </nav>
      <div className="flex min-w-0 items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={t("common.back")}
          disabled={!parts.length}
          onClick={() => browse(parts.slice(0, -1).join("/"))}
        >
          <ArrowUp aria-hidden="true" />
        </Button>
        <AdminSearchField
          className="flex-1 sm:max-w-none"
          value={request.q}
          label={t("storage.search")}
          onValueChange={(q) => update({ path: request.path, q })}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={t("storage.refresh")}
          onClick={refresh}
          disabled={loading}
        >
          <RefreshCw
            aria-hidden="true"
            className={loading ? "motion-safe:animate-spin" : undefined}
          />
        </Button>
      </div>
      <AdminQueryState
        query={{
          isPending: loading && !page,
          isError: Boolean(error),
          isFetching: loading,
          error,
          refetch: refresh,
        }}
        empty={!loading && !error && page?.items.length === 0}
        emptyDescription={
          request.q
            ? t("adminUi.storageFilesNoMatches", {
                defaultValue:
                  "No files or folders match this search. Clear it to see the folder contents.",
              })
            : t("storage.empty")
        }
      />
      {loading && page ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("common.loading")}
        </p>
      ) : null}
      <ul
        aria-busy={loading}
        className="max-h-72 min-w-0 space-y-1 overflow-auto overscroll-contain"
      >
        {page?.items.map((item) => (
          <li key={`${item.kind}:${item.key}`} className="min-w-0">
            {item.kind === "directory" ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full justify-start"
                onClick={() => browse(item.key)}
              >
                <Folder aria-hidden="true" />
                <span className="truncate">{item.name}</span>
              </Button>
            ) : onFile ? (
              <Button
                type="button"
                variant={selected?.includes(item.key) ? "default" : "ghost"}
                size="sm"
                className="w-full justify-start"
                onClick={() => onFile(item)}
                aria-pressed={Boolean(selected?.includes(item.key))}
              >
                <FileVideo aria-hidden="true" />
                <span className="truncate">{item.name}</span>
              </Button>
            ) : (
              <span className="flex items-center gap-2 px-3 py-1 text-sm text-muted-foreground">
                <FileVideo aria-hidden="true" className="size-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{item.name}</span>
                {item.bytes ? (
                  <span className="shrink-0 tabular-nums">
                    {new Intl.NumberFormat(i18n.language, {
                      style: "unit",
                      unit: "megabyte",
                      maximumFractionDigits: 1,
                    }).format(Number(item.bytes) / 1_000_000)}
                  </span>
                ) : null}
              </span>
            )}
          </li>
        ))}
      </ul>
      {page?.cursor ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => {
            if (page.cursor) update({ ...request, cursor: page.cursor });
          }}
        >
          {t("storage.more")}
        </Button>
      ) : null}
      <div className="space-y-2 border-t border-border pt-4">
        <label htmlFor={folderId} className="text-sm font-medium">
          {t("storage.folder")}
        </label>
        <div className="flex flex-wrap gap-2">
          <Input
            id={folderId}
            disabled={mkdirPending}
            value={name}
            className="min-w-28 flex-1"
            aria-label={t("storage.folder")}
            placeholder={t("storage.folder")}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              if (!name.trim() || mkdirPending) return;
              mkdir(name.trim());
              setName("");
            }}
          />
          <Button
            type="button"
            variant="outline"
            disabled={!name.trim() || mkdirPending}
            onClick={() => {
              mkdir(name.trim());
              setName("");
            }}
          >
            {mkdirPending ? (
              <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />
            ) : null}
            {mkdirPending
              ? t("adminUi.storageCreatingFolder", { defaultValue: "Creating…" })
              : t("storage.mkdir")}
          </Button>
        </div>
        <Feedback error={mkdirError} />
      </div>
      {onSelect ? (
        <Button type="button" variant="outline" onClick={() => onSelect(request.path)}>
          {t("storage.select")}
        </Button>
      ) : null}
    </section>
  );
}
