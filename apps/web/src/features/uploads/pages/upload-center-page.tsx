import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Check, FileVideo, History, Layers3, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Feedback } from "@/components/shared/feedback";
import { uploadManager, useUploadQueue } from "../upload-store";
import type { UploadJob } from "../types";
import { UploadStatusBadge } from "../components/upload-display";
import { formatUploadSize } from "../utils/format-upload-size";
import { UploadHistory } from "../components/upload-history";

export function UploadCenterPage() {
  const { t } = useTranslation();
  const jobs = useUploadQueue((state) => state.jobs);
  const warning = useUploadQueue((state) => state.warning);
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "history" ? "history" : "active";
  const active = jobs.filter((job) => job.state !== "READY" && job.state !== "CANCELLED");
  const lastReady = jobs.reduce<UploadJob | undefined>((latest, job) =>
    job.state === "READY" && (job.server?.updatedAt ?? "") >= (latest?.server?.updatedAt ?? "")
      ? job : latest, undefined);
  const selectView = (value: string) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    if (value === "history") next.set("view", value);
    else next.delete("view");
    return next;
  });
  return (
    <section className="space-y-6">
      <AdminPageHeader
        title={t("uploadQueue.title")}
        description={t("uploadQueue.help")}
        actions={
          <>
            {view === "active" ? (
              <Button variant="outline" onClick={() => void uploadManager.sync()}>
                {t("uploadQueue.refresh")}
              </Button>
            ) : null}
            <Button asChild>
              <Link to="/admin/media/upload">
                <Upload aria-hidden="true" />
                {t("uploadQueue.add")}
              </Link>
            </Button>
          </>
        }
      />
      <Tabs value={view} onValueChange={selectView} className="space-y-4">
        <TabsList aria-label={t("uploadQueue.uploadViews")}>
          <TabsTrigger value="active" className="gap-2">
            <Layers3 className="size-4" aria-hidden="true" />{t("uploadQueue.activeTab")}
            <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums">{active.length}</span>
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-2">
            <History className="size-4" aria-hidden="true" />{t("uploadQueue.historyTab")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="active" className="space-y-4">
          <Feedback error={warning ? new Error(warning) : undefined} />
          {lastReady ? (
            <p role="status" className="flex items-center gap-2 rounded-lg border border-success/25 bg-success/5 px-3 py-2.5 text-sm">
              <Check className="size-4 shrink-0 text-success" aria-hidden="true" />
              <span className="break-all">{t("uploadQueue.lastReady", { name: lastReady.name })}</span>
            </p>
          ) : null}
          {active.length ? (
            <ul className="surface-panel divide-y divide-border rounded-xl border border-border bg-card px-4 sm:px-5">
              {active.toReversed().map((job) => <UploadRow key={job.id} job={job} />)}
            </ul>
          ) : (
            <div className="surface-panel space-y-2 rounded-xl border border-dashed border-border bg-card px-4 py-12 text-center">
              <Upload className="mx-auto mb-3 size-8 text-muted-foreground" aria-hidden="true" />
              <h2 className="font-medium">{t("uploadQueue.noActive")}</h2>
              <p className="text-sm text-muted-foreground">{t("uploadQueue.noActiveHelp")}</p>
              <Button type="button" variant="outline" size="sm" onClick={() => selectView("history")}>
                {t("uploadQueue.historyTab")}
              </Button>
            </div>
          )}
        </TabsContent>
        <TabsContent value="history"><UploadHistory onManage={() => selectView("active")} /></TabsContent>
      </Tabs>
    </section>
  );
}
function UploadRow({ job }: { job: UploadJob }) {
  const { t, i18n } = useTranslation();
  const [resumeHere, setResumeHere] = useState(false);
  const [busy, setBusy] = useState(false);
  const terminal = job.state === "READY" || job.state === "CANCELLED";
  const processing = job.state === "QUEUED" || job.state === "PROCESSING";
  const running = ["PENDING", "PREPARING", "VERIFYING", "UPLOADING", "RETRY_WAIT"].includes(
    job.state,
  );
  const received = Boolean(
    job.server && job.server.parts.reduce((sum, part) => sum + part.size, 0) === job.size,
  );
  const needsFile =
    !job.file &&
    !received &&
    !terminal &&
    !processing &&
    job.state !== "CANCELLING" &&
    job.server?.status !== "ERROR";
  const remote = job.state === "REMOTE";
  const showFilePicker = (needsFile && (!remote || resumeHere)) || job.error === "UPLOAD_FILE_MISMATCH";
  const size = (bytes: number) => formatUploadSize(bytes, i18n.language);
  const action = async (operation: () => Promise<void>) => {
    setBusy(true);
    try {
      await operation();
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="min-w-0 space-y-3 py-5" data-upload-id={job.id}>
      <div className="flex flex-wrap items-start gap-3">
        <FileVideo className="mt-1 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 className="break-all text-sm font-medium">{job.name}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {size(job.bytes)} / {size(job.size)}
          </p>
        </div>
        <UploadStatusBadge status={job.state} />
      </div>
      <Progress
        value={job.bytes}
        max={job.size || 1}
        aria-label={`${t("uploadQueue.transfer")}: ${job.name}`}
        className="h-1.5"
      />
      {job.speed > 0 && job.state === "UPLOADING" ? (
        <p className="text-xs tabular-nums text-muted-foreground">
          {t("uploadQueue.speed", {
            speed: size(job.speed),
            minutes: Math.max(1, Math.ceil((job.size - job.bytes) / job.speed / 60)),
          })}
        </p>
      ) : null}
      {processing ? (
        <p className="text-sm text-muted-foreground">{t("uploadQueue.processingHelp")}</p>
      ) : null}
      {remote && !showFilePicker ? (
        <p className="text-sm text-muted-foreground">{t("uploadQueue.remoteHelp")}</p>
      ) : null}
      {showFilePicker ? (
        <p id={`hint-${job.id}`} className="text-sm text-muted-foreground">
          {t(remote ? "uploadQueue.remoteResumeHelp" : "uploadQueue.needsFile")}
        </p>
      ) : null}
      <Feedback error={job.error ? new Error(job.error) : undefined} />
      {!terminal ? (
        <div className="flex flex-wrap items-center gap-2">
          {running ? (
            <Button variant="outline" disabled={busy} onClick={() => uploadManager.pause(job.id)}>
              {t("uploadQueue.pause")}
            </Button>
          ) : null}
          {!running && !processing && !needsFile && job.state !== "CANCELLING" ? (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void action(() => uploadManager.retry(job.id))}
            >
              {t(job.state === "ERROR" ? "uploadQueue.retry" : "uploadQueue.resume")}
            </Button>
          ) : null}
          {remote && !showFilePicker ? (
            <Button variant="outline" disabled={busy} onClick={() => setResumeHere(true)}>
              {t("uploadQueue.resumeHere")}
            </Button>
          ) : null}
          {showFilePicker ? (
            <div className="max-w-full">
              <label htmlFor={`file-${job.id}`} className="mb-1 block text-xs font-medium">
                {t("uploadQueue.selectFile")}
              </label>
              <Input
                id={`file-${job.id}`}
                type="file"
                accept=".mp4,.m4v,.mov,.webm,.mkv"
                disabled={busy || running}
                aria-describedby={`hint-${job.id}`}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) uploadManager.attach(job.id, file);
                  event.target.value = "";
                }}
              />
            </div>
          ) : null}
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => {
              if (window.confirm(t("uploadQueue.confirmCancel")))
                void action(() => uploadManager.cancel(job.id));
            }}
          >
            {t("uploadQueue.cancel")}
          </Button>
        </div>
      ) : null}
    </li>
  );
}
