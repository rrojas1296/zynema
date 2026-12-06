import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Upload, FileVideo, X, ArrowLeft, Check, FolderUp } from "lucide-react";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { SelectItem } from "@/components/ui/select";
import { SelectField } from "@/components/shared/select-field";
import { FormField } from "@/components/shared/form-field";
import { Feedback } from "@/components/shared/feedback";
import { ImportTargetFields } from "@/features/imports/components/import-target-fields";
import type { ImportTarget } from "@/features/imports/components/import-target-fields";
import { MediaTargetPicker } from "@/features/admin/components/media-target-picker";
import { addEpisodeService } from "@/features/admin/services/operations-services";
import { useFetchStorageDetail } from "@/features/storage/hooks/use-storage";
import { StorageTargetPicker } from "@/features/storage/components/storage-target-picker";
import { inferMediaName } from "@/features/imports/utils/infer-media-name";
import { useUploadFile } from "@/features/uploads/hooks/use-upload-file";
import { resolveUploadTarget } from "@/features/uploads/services/resolve-upload-target";
import { abortUploadService } from "@/features/uploads/services/upload-services";
import type { MediaType } from "@/features/catalog/types/catalog.types";
import { v4 } from "@/lib/installation-id";

type Job = {
  id: string;
  file: File;
  metadata: ImportTarget;
  season?: number;
  episode?: number;
  bytes: number;
  status: "PENDING" | "UPLOADING" | "PROCESSING" | "READY" | "ERROR";
  error?: unknown;
  targetId?: string;
  cleanupId?: string;
};
const supported = /\.(?:mp4|m4v|mov|webm|mkv)$/i;
const validIdentity = (value: ImportTarget) =>
  value.tmdbId
    ? Number.isInteger(value.tmdbId) && value.tmdbId > 0
    : Boolean(
        value.title?.trim() &&
        value.title.trim().length <= 300 &&
        (value.year === undefined ||
          (Number.isInteger(value.year) && value.year >= 1870 && value.year <= 2200)),
      );

export function MediaUploadPage() {
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  const [type, setType] = useState<MediaType>(params.get("type") === "SERIES" ? "SERIES" : "MOVIE");
  const [mode, setMode] = useState(params.get("media") ? "existing" : "new");
  const [mediaId, setMediaId] = useState(params.get("media") ?? "");
  const [series, setSeries] = useState<ImportTarget>({});
  const [jobs, setJobs] = useState<Job[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [storageId, setStorageId] = useState("");
  const [folder, setFolder] = useState("");
  const [stage, setStage] = useState<"configure" | "review" | "result">("configure");
  const [running, setRunning] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  const targets = useRef(new Map<string, string>());
  const storage = useFetchStorageDetail(storageId);
  const upload = useUploadFile();
  const client = useQueryClient();
  useEffect(() => () => controller.current?.abort(), []);
  const valid =
    jobs.length > 0 &&
    Boolean(storage.data?.data.enabled) &&
    (mode === "existing"
      ? Boolean(mediaId)
      : type === "SERIES"
        ? validIdentity(series)
        : jobs.every((job) => validIdentity(job.metadata))) &&
    (type === "MOVIE" ||
      jobs.every(
        (job) =>
          Number.isInteger(job.season) &&
          job.season! >= 0 &&
          job.season! <= 999 &&
          Number.isInteger(job.episode) &&
          job.episode! >= 1 &&
          job.episode! <= 9999,
      ));
  const total = jobs.reduce((sum, job) => sum + job.file.size, 0);
  const loaded = jobs.reduce((sum, job) => sum + job.bytes, 0);
  const size = (bytes: number) =>
    new Intl.NumberFormat(i18n.language, {
      style: "unit",
      unit: "megabyte",
      maximumFractionDigits: 1,
    }).format(bytes / 1_000_000);
  function patch(id: string, change: Partial<Job>) {
    setJobs((previous) => previous.map((job) => (job.id === id ? { ...job, ...change } : job)));
  }
  function append(files: File[]) {
    if (stage !== "configure" || running) return;
    const next = [...jobs];
    const issues: string[] = [];
    for (const file of files) {
      if (
        !supported.test(file.name) ||
        file.size <= 0 ||
        file.size > 64 * 1024 ** 3 ||
        file.name.length > 255
      ) {
        issues.push(t("mediaAdmin.invalidFile", { name: file.name }));
        continue;
      }
      if (
        next.some(
          (job) =>
            job.file.name === file.name &&
            job.file.size === file.size &&
            job.file.lastModified === file.lastModified,
        )
      ) {
        issues.push(t("mediaAdmin.duplicateFile", { name: file.name }));
        continue;
      }
      if (next.length >= 20) {
        issues.push(t("mediaAdmin.fileLimit"));
        break;
      }
      const inferred = inferMediaName(file.name);
      next.push({
        id: v4(),
        file,
        metadata: {},
        season:
          inferred.season ?? (params.has("season") ? Number(params.get("season")) : undefined),
        episode:
          inferred.episode ?? (params.has("episode") ? Number(params.get("episode")) : undefined),
        bytes: 0,
        status: "PENDING",
      });
    }
    setJobs(next);
    setWarnings(issues);
  }
  async function run() {
    if (running || !valid) return;
    const active = new AbortController();
    controller.current = active;
    setRunning(true);
    try {
      for (const job of jobs.filter((item) => item.status !== "READY")) {
        if (active.signal.aborted) break;
        patch(job.id, { status: "UPLOADING", error: undefined });
        let sessionId = job.cleanupId;
        try {
          let targetId = job.targetId;
          if (!targetId) {
            const identity =
              mode === "existing" ? { mediaId } : type === "SERIES" ? series : job.metadata;
            const key = JSON.stringify([
              type,
              identity,
              mode === "new" && type === "MOVIE" && !job.metadata.tmdbId ? job.id : undefined,
            ]);
            let parent = targets.current.get(key);
            if (!parent) {
              parent = await resolveUploadTarget({ type, ...identity }, active.signal);
              targets.current.set(key, parent);
            }
            if (active.signal.aborted) throw new DOMException("Aborted", "AbortError");
            targetId =
              type === "SERIES"
                ? (
                    await addEpisodeService({
                      id: parent,
                      season: job.season!,
                      episode: job.episode!,
                      title: inferMediaName(job.file.name).title || job.file.name,
                    })
                  ).data.id
                : parent;
            patch(job.id, { targetId });
          }
          if (active.signal.aborted) throw new DOMException("Aborted", "AbortError");
          await upload.mutateAsync({
            file: job.file,
            target: { kind: type === "MOVIE" ? "movie" : "episode", targetId, storageId, folder },
            signal: active.signal,
            cleanupId: sessionId,
            session: (id) => {
              sessionId = id;
              patch(job.id, { cleanupId: id });
            },
            progress: (bytes) =>
              patch(job.id, {
                bytes: Math.min(bytes, job.file.size),
                status: bytes >= job.file.size ? "PROCESSING" : "UPLOADING",
              }),
          });
          patch(job.id, { status: "READY", bytes: job.file.size });
        } catch (error) {
          patch(job.id, {
            status: active.signal.aborted && !sessionId ? "PENDING" : "ERROR",
            bytes: 0,
            error: active.signal.aborted && !sessionId ? undefined : error,
          });
        }
      }
    } finally {
      controller.current = null;
      setRunning(false);
      setStage("result");
    }
  }
  async function cleanup(job: Job) {
    if (!job.cleanupId || running) return;
    setRunning(true);
    setCleaning(true);
    try {
      const status = await abortUploadService(job.cleanupId);
      await Promise.all(
        [
          ["admin", "media"],
          ["admin", "processing"],
          ["admin", "dashboard"],
          ["catalog"],
          ["home"],
          ["media"],
          ["favorites"],
        ].map((queryKey) => client.invalidateQueries({ queryKey })),
      );
      patch(job.id, {
        cleanupId: undefined,
        error: undefined,
        status: status === "READY" ? "READY" : "PENDING",
        bytes: status === "READY" ? job.file.size : 0,
      });
    } catch (error) {
      patch(job.id, { error });
    } finally {
      setRunning(false);
      setCleaning(false);
    }
  }
  function reset() {
    setJobs([]);
    setWarnings([]);
    targets.current.clear();
    setStage("configure");
    setSeries({});
  }
  return (
    <section className="min-w-0 max-w-5xl space-y-6">
      <Button asChild variant="link" className="px-0">
        <Link to="/admin/media">
          <ArrowLeft aria-hidden="true" />
          {t("nav.media")}
        </Link>
      </Button>
      <AdminPageHeader
        title={t("mediaAdmin.uploadLocal")}
        description={t("mediaAdmin.uploadHelp")}
      />
      <ol aria-label={t("mediaAdmin.steps")} className="grid gap-3 text-sm sm:grid-cols-3">
        {["configure", "review", "result"].map((step, index) => (
          <li
            key={step}
            aria-current={stage === step ? "step" : undefined}
            className={
              stage === step
                ? "rounded-lg border border-border bg-secondary p-3 font-medium text-foreground"
                : "rounded-lg border border-transparent p-3 text-muted-foreground"
            }
          >
            <span className="mr-2 inline-grid size-6 place-items-center rounded-full border text-xs">
              {index + 1}
            </span>
            {t(`mediaAdmin.step_${step}`)}
          </li>
        ))}
      </ol>
      {storageId && storage.isError ? <AdminQueryState query={storage} /> : null}
      {stage === "configure" ? (
        <>
          <AdminSection
            title={t("adminUi.ingestUploadFiles", { defaultValue: "Choose local files" })}
            description={t("adminUi.ingestUploadFilesHelp", {
              defaultValue:
                "Add up to 20 video files. Assign each movie separately, or group episodes under one series.",
            })}
          >
            <div
              className="grid justify-items-center gap-3 rounded-xl border border-dashed border-border bg-secondary/40 px-5 py-8 text-center"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                append(Array.from(event.dataTransfer.files));
              }}
            >
              <FolderUp className="size-7 text-muted-foreground" aria-hidden="true" />
              <p className="font-medium">{t("uploads.drop")}</p>
              <p className="text-xs text-muted-foreground">{t("mediaAdmin.fileFormats")}</p>
              <Button type="button" variant="outline" onClick={() => input.current?.click()}>
                <Upload aria-hidden="true" />
                {t("mediaAdmin.chooseFiles")}
              </Button>
              <Input
                ref={input}
                type="file"
                multiple
                accept=".mp4,.m4v,.mov,.webm,.mkv"
                className="sr-only"
                tabIndex={-1}
                aria-label={t("mediaAdmin.chooseFiles")}
                onChange={(event) => {
                  append(Array.from(event.target.files ?? []));
                  event.target.value = "";
                }}
              />
            </div>
            {warnings.length ? (
              <ul role="status" className="space-y-1 text-sm text-warning">
                {warnings.map((warning, index) => (
                  <li key={index}>{warning}</li>
                ))}
              </ul>
            ) : null}
            <p role="status" className="text-sm text-muted-foreground">
              {t("adminUi.ingestUploadSelection", {
                defaultValue: "{{selected}} / 20 files selected · {{size}}",
                selected: jobs.length,
                size: size(total),
              })}
            </p>
          </AdminSection>
          {jobs.length ? (
            <AdminSection
              title={t("adminUi.ingestUploadTarget", { defaultValue: "Choose the media target" })}
              description={t("adminUi.ingestUploadTargetHelp", {
                defaultValue:
                  "For new movies, set metadata on each file below. For a series, select shared metadata here and assign episodes below.",
              })}
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField id="upload-media-type" label={t("catalog.type")}>
                  <SelectField
                    id="upload-media-type"
                    value={type}
                    onValueChange={(value) => {
                      setType(value === "SERIES" ? "SERIES" : "MOVIE");
                      setMediaId("");
                      setSeries({});
                      setJobs((previous) => previous.map((job) => ({ ...job, metadata: {} })));
                    }}
                  >
                    <SelectItem value="MOVIE">{t("nav.movies")}</SelectItem>
                    <SelectItem value="SERIES">{t("nav.series")}</SelectItem>
                  </SelectField>
                </FormField>
                <FormField id="upload-target-mode" label={t("imports.metadata")}>
                  <SelectField
                    id="upload-target-mode"
                    value={mode}
                    onValueChange={(value) => {
                      setMode(value);
                      setMediaId("");
                    }}
                  >
                    <SelectItem value="new">{t("mediaAdmin.newTarget")}</SelectItem>
                    <SelectItem value="existing">{t("mediaAdmin.existing")}</SelectItem>
                  </SelectField>
                </FormField>
                {mode === "existing" ? (
                  <div className="sm:col-span-2">
                    <MediaTargetPicker type={type} value={mediaId} onValueChange={setMediaId} />
                  </div>
                ) : type === "SERIES" ? (
                  <div className="sm:col-span-2">
                    <ImportTargetFields
                      key={`series-${jobs[0].id}`}
                      fileKey={jobs[0].file.name}
                      id="upload-series-metadata"
                      initial={series}
                      type="SERIES"
                      change={setSeries}
                    />
                  </div>
                ) : null}
              </div>
            </AdminSection>
          ) : null}
        </>
      ) : (
        <AdminSection title={t("mediaAdmin.review")}>
          <p className="mt-2 text-sm text-muted-foreground">
            {t(type === "MOVIE" ? "nav.movies" : "nav.series")} ·{" "}
            {t("mediaAdmin.total", { count: jobs.length })} · {size(total)}
          </p>
          <p className="mt-1 break-all text-sm text-muted-foreground">
            {storage.data?.data.name} {folder ? ` / ${folder}` : ""}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("mediaAdmin.targetLabel")}:{" "}
            {mode === "existing"
              ? t("mediaAdmin.existing")
              : type === "SERIES"
                ? (series.title ?? `TMDB · ${series.tmdbId}`)
                : t("mediaAdmin.perFile")}
          </p>
        </AdminSection>
      )}
      {jobs.length ? (
        <AdminSection
          title={
            stage === "configure"
              ? t("adminUi.ingestUploadAssignments", { defaultValue: "File assignments" })
              : t("adminUi.ingestUploadProgress", { defaultValue: "File progress" })
          }
          description={
            stage === "configure"
              ? t("adminUi.ingestUploadAssignmentsHelp", {
                  defaultValue:
                    "Review the identity and episode numbers for every file before continuing.",
                })
              : t("adminUi.ingestUploadProgressHelp", {
                  defaultValue:
                    "Track transfer and processing for each file. Resolve pending cleanup before starting a new batch.",
                })
          }
        >
          <ul className="divide-y divide-border">
            {jobs.map((job) => (
              <li key={job.id} className="min-w-0 space-y-4 py-5 first:pt-0">
                <div className="flex items-start gap-3">
                  <FileVideo
                    className="mt-1 size-5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="break-all text-sm font-medium">{job.file.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {size(job.file.size)}
                      {stage !== "configure" ? ` · ${t(`status.${job.status}`)}` : ""}
                    </p>
                  </div>
                  {stage === "configure" ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`${t("common.remove")}: ${job.file.name}`}
                      onClick={() =>
                        setJobs((previous) => previous.filter((item) => item.id !== job.id))
                      }
                    >
                      <X aria-hidden="true" />
                    </Button>
                  ) : job.status === "READY" ? (
                    <Check aria-hidden="true" className="size-5 text-success" />
                  ) : null}
                </div>
                {stage === "configure" && type === "MOVIE" && mode === "new" ? (
                  <ImportTargetFields
                    key={`${job.id}-${type}`}
                    fileKey={job.file.name}
                    id={`upload-metadata-${job.id}`}
                    initial={job.metadata}
                    type={type}
                    change={(metadata) => patch(job.id, { metadata })}
                  />
                ) : null}
                {type === "SERIES" ? (
                  stage === "configure" ? (
                    <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
                      <FormField id={`${job.id}-season`} label={t("imports.season")}>
                        <Input
                          id={`${job.id}-season`}
                          type="number"
                          min={0}
                          max={999}
                          value={job.season ?? ""}
                          onChange={(event) =>
                            patch(job.id, {
                              season:
                                event.target.value === "" ? undefined : Number(event.target.value),
                            })
                          }
                        />
                      </FormField>
                      <FormField id={`${job.id}-episode`} label={t("imports.episode")}>
                        <Input
                          id={`${job.id}-episode`}
                          type="number"
                          min={1}
                          max={9999}
                          value={job.episode ?? ""}
                          onChange={(event) =>
                            patch(job.id, {
                              episode:
                                event.target.value === "" ? undefined : Number(event.target.value),
                            })
                          }
                        />
                      </FormField>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {t("catalog.season", { number: job.season })} ·{" "}
                      {t("catalog.episode", { number: job.episode })}
                    </p>
                  )
                ) : stage !== "configure" && mode === "new" ? (
                  <p className="text-sm text-muted-foreground">
                    {job.metadata.title ?? `TMDB · ${job.metadata.tmdbId}`}
                  </p>
                ) : null}
                {stage !== "configure" ? (
                  <Progress
                    value={job.bytes}
                    max={job.file.size}
                    aria-label={job.file.name}
                    className="h-1"
                  />
                ) : null}
                <Feedback error={job.error} />
                {job.cleanupId && !running ? (
                  <div className="space-y-2">
                    <p className="break-all text-xs text-warning">
                      {t("mediaAdmin.cleanupPending", { id: job.cleanupId })}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={running}
                      onClick={() => void cleanup(job)}
                    >
                      {t("mediaAdmin.retryCleanup")}
                    </Button>
                  </div>
                ) : null}
                {job.targetId && job.status === "READY" ? (
                  <Button asChild variant="link" className="h-auto p-0">
                    <Link to="/admin/media">{t("mediaAdmin.viewMedia")}</Link>
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </AdminSection>
      ) : null}
      {jobs.length &&
      (stage === "configure" ||
        (stage === "result" && jobs.some((job) => job.status !== "READY"))) ? (
        <AdminSection
          title={t("adminUi.ingestUploadDestination", { defaultValue: "Storage destination" })}
          description={t("adminUi.ingestUploadDestinationHelp", {
            defaultValue: "Choose enabled storage and an optional folder for this batch.",
          })}
        >
          <fieldset
            disabled={running || jobs.some((job) => job.cleanupId)}
            className="grid min-w-0 gap-4 sm:grid-cols-2"
          >
            <FormField id="upload-target-storage" label={t("nav.storage")}>
              <StorageTargetPicker
                id="upload-target-storage"
                disabled={running || jobs.some((job) => Boolean(job.cleanupId))}
                value={storageId}
                onValueChange={setStorageId}
              />
            </FormField>
            <FormField id="upload-target-folder" label={t("storage.prefix")}>
              <Input
                id="upload-target-folder"
                value={folder}
                onChange={(event) => setFolder(event.target.value)}
              />
            </FormField>
            <p className="text-sm text-muted-foreground sm:col-span-2">
              {t("mediaAdmin.noStorage")}{" "}
              <Link to="/admin/storage/new" className="underline">
                {t("nav.storage")}
              </Link>
            </p>
          </fieldset>
        </AdminSection>
      ) : null}
      {stage !== "configure" && total > 0 ? (
        <div className="space-y-2" role="status" aria-live="polite">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{t("uploads.total")}</span>
            <span className="tabular-nums">
              {size(loaded)} / {size(total)}
            </span>
          </div>
          <Progress aria-label={t("uploads.total")} value={loaded} max={total} />
        </div>
      ) : null}
      {stage === "configure" && jobs.length > 0 && !valid ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("adminUi.ingestUploadIncomplete", {
            defaultValue:
              "Complete every media assignment and select enabled storage to review this upload.",
          })}
        </p>
      ) : null}
      {stage === "result" ? (
        <p role="status" className="rounded-lg bg-secondary p-4 text-sm">
          {t("adminUi.ingestUploadResult", {
            defaultValue:
              "{{ready}} of {{total}} files ready. Review file statuses above before retrying unfinished uploads or starting a new batch.",
            ready: jobs.filter((job) => job.status === "READY").length,
            total: jobs.length,
          })}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        {stage === "configure" ? (
          <Button type="button" disabled={!valid} onClick={() => setStage("review")}>
            {t("mediaAdmin.review")}
          </Button>
        ) : (
          <>
            <Button
              type="button"
              disabled={running || !valid || jobs.every((job) => job.status === "READY")}
              onClick={() => void run()}
            >
              <Upload aria-hidden="true" />
              {t(stage === "result" ? "mediaAdmin.retryPending" : "uploads.submit")}
            </Button>
            {running ? (
              <Button
                type="button"
                variant="outline"
                disabled={cleaning}
                onClick={() => controller.current?.abort()}
              >
                {t("player.cancel")}
              </Button>
            ) : stage === "review" || jobs.every((job) => !job.targetId && !job.cleanupId) ? (
              <Button type="button" variant="outline" onClick={() => setStage("configure")}>
                {t("common.back")}
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                disabled={jobs.some((job) => Boolean(job.cleanupId))}
                onClick={reset}
              >
                {t("mediaAdmin.startNew")}
              </Button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
