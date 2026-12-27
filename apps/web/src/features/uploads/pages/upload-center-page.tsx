import { useState } from "react";
import { Link } from "react-router";
import { Check, FileVideo, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Feedback } from "@/components/shared/feedback";
import { uploadManager, useUploadQueue } from "../upload-store";
import type { UploadJob } from "../types";

export function UploadCenterPage() {
  const { t } = useTranslation();
  const jobs = useUploadQueue((state) => state.jobs);
  const warning = useUploadQueue((state) => state.warning);
  return (
    <section className="space-y-6">
      <AdminPageHeader
        title={t("uploadQueue.title")}
        description={t("uploadQueue.help")}
        actions={
          <>
            <Button variant="outline" onClick={() => void uploadManager.sync()}>
              {t("uploadQueue.refresh")}
            </Button>
            <Button asChild>
              <Link to="/admin/media/upload">
                <Upload aria-hidden="true" />
                {t("uploadQueue.add")}
              </Link>
            </Button>
          </>
        }
      />
      <Feedback error={warning ? new Error(warning) : undefined} />
      {!jobs.length ? (
        <div className="space-y-2 py-12 text-center">
          <Upload className="mx-auto mb-4 size-8 text-muted-foreground" aria-hidden="true" />
          <h2 className="font-medium">{t("uploadQueue.empty")}</h2>
          <p className="text-sm text-muted-foreground">{t("uploadQueue.emptyHelp")}</p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {jobs.toReversed().map((job) => (
            <UploadRow key={job.id} job={job} />
          ))}
        </ul>
      )}
    </section>
  );
}
function UploadRow({ job }: { job: UploadJob }) {
  const { t, i18n } = useTranslation();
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
  const size = (bytes: number) => {
    const scale =
      bytes >= 1_000_000_000
        ? 1_000_000_000
        : bytes >= 1_000_000
          ? 1_000_000
          : bytes >= 1000
            ? 1000
            : 1;
    const unit =
      scale === 1_000_000_000
        ? "gigabyte"
        : scale === 1_000_000
          ? "megabyte"
          : scale === 1000
            ? "kilobyte"
            : "byte";
    return new Intl.NumberFormat(i18n.language, {
      style: "unit",
      unit,
      maximumFractionDigits: 1,
    }).format(bytes / scale);
  };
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
      <div className="flex items-start gap-3">
        <FileVideo className="mt-1 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 className="break-all text-sm font-medium">{job.name}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {t(`uploadQueue.${job.state}`)} · {size(job.bytes)} / {size(job.size)}
          </p>
        </div>
        {job.state === "READY" ? (
          <Check className="size-5 shrink-0 text-success" aria-label={t("uploadQueue.READY")} />
        ) : null}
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
      {needsFile || job.error === "UPLOAD_FILE_MISMATCH" ? (
        <p id={`hint-${job.id}`} className="text-sm text-muted-foreground">
          {t("uploadQueue.needsFile")}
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
          {needsFile || job.error === "UPLOAD_FILE_MISMATCH" ? (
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
