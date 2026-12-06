import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { AdminSection } from "@/features/admin/components/admin-section";
import { useTranslation } from "react-i18next";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { useDebounce } from "@/hooks/use-debounce";
import { StorageExplorer } from "@/features/storage/components/storage-explorer";
import {
  useCreateStorageDirectory,
  useFetchStorageEntries,
  useScanStorage,
} from "@/features/storage/hooks/use-storage";
import type { BrowseStorageRequest, StorageEntry } from "@/features/storage/types/storage.types";

export function SavedStorageExplorer({
  id,
  onFile,
  selected,
}: {
  id: string;
  onFile?: (file: StorageEntry) => void;
  selected?: string[];
}) {
  const [request, update] = useState<BrowseStorageRequest>({ path: "", q: "" });
  const q = useDebounce(request.q);
  const list = useFetchStorageEntries(id, { ...request, q });
  const mkdir = useCreateStorageDirectory(id);
  const scan = useScanStorage();
  const { t } = useTranslation();
  return (
    <div className="min-w-0 space-y-8">
      <StorageExplorer
        request={request}
        update={update}
        page={list.data?.data}
        error={list.error}
        mkdirPending={mkdir.isPending}
        mkdirError={mkdir.error}
        loading={list.isFetching}
        refresh={() => void list.refetch()}
        mkdir={(name) => mkdir.mutate({ id, path: request.path, name })}
        onFile={onFile}
        selected={selected}
      />
      {!onFile ? (
        <AdminSection
          title={t("adminUi.storageScanTitle", { defaultValue: "Scan for changes" })}
          description={t("adminUi.storageScanDescription", {
            defaultValue: "Check the current folder for new, missing, or changed files.",
          })}
        >
          <Button
            type="button"
            variant="outline"
            disabled={scan.isPending}
            onClick={() => scan.mutate({ id, path: request.path })}
          >
            {scan.isPending ? (
              <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />
            ) : null}
            {scan.isPending
              ? t("adminUi.storageScanning", { defaultValue: "Scanning…" })
              : t("operations.scan")}
          </Button>
          <Feedback error={scan.error} />
          {scan.data ? (
            <p role="status" className="text-sm text-muted-foreground">
              {t("operations.scanCount", {
                newFiles: scan.data.data.newFiles.length,
                missing: scan.data.data.missing.length,
                changed: scan.data.data.changed.length,
              })}
              {scan.data.data.truncated ? ` ${t("operations.truncated")}` : ""}
            </p>
          ) : null}
        </AdminSection>
      ) : null}
    </div>
  );
}
