import { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Link, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { EMPTY_SELECT_VALUE, SelectField } from "@/components/shared/select-field";
import { SelectGroup, SelectItem, SelectLabel } from "@/components/ui/select";
import { useFetchAdminMediaDetails } from "@/features/admin/hooks/use-admin-data";
import { useFetchStorage } from "@/features/storage/hooks/use-storage";
import { useUploadFile } from "@/features/uploads/hooks/use-upload-file";
import { v4 } from "@/lib/installation-id";

interface Job {
  id: string;
  file: File;
  bytes: number;
  status: "PENDING" | "UPLOADING" | "READY" | "ERROR";
  error?: unknown;
}

export function UploadsPage() {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const [storageId, setStorageId] = useState("");
  const [folder, setFolder] = useState("");
  const [episodeId, setEpisode] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [running, setRunning] = useState(false);
  const current = useRef<AbortController | null>(null);
  const storage = useFetchStorage();
  const media = useFetchAdminMediaDetails(id);
  const upload = useUploadFile();
  const item = media.data?.data;
  const total = jobs.reduce((size, job) => size + job.file.size, 0);
  const loaded = jobs.reduce((size, job) => size + job.bytes, 0);
  const base = `/admin/${item?.type === "SERIES" ? "series" : "movies"}/${id}`;
  useEffect(() => () => current.current?.abort(), []);

  function append(files: File[]) {
    if (!running)
      setJobs((previous) =>
        [
          ...previous,
          ...files
            .filter((file) => /\.(?:mp4|m4v|mov|webm|mkv)$/i.test(file.name))
            .map((file): Job => ({ id: v4(), file, bytes: 0, status: "PENDING" })),
        ].slice(0, 20),
      );
  }

  async function run() {
    if (!item || !storageId || running) return;
    const kind = item.type === "MOVIE" ? "movie" : "episode";
    const targetId = kind === "movie" ? id : episodeId;
    if (!targetId) return;
    const controller = new AbortController();
    current.current = controller;
    setRunning(true);
    const patch = (id: string, properties: Partial<Job>) =>
      setJobs((batch) => batch.map((job) => (job.id === id ? { ...job, ...properties } : job)));
    try {
      for (const job of jobs.filter(({ status }) => status !== "READY")) {
        if (controller.signal.aborted) break;
        patch(job.id, { status: "UPLOADING", bytes: 0, error: undefined });
        try {
          await upload.mutateAsync({
            file: job.file,
            target: { kind, targetId, storageId, folder },
            signal: controller.signal,
            progress: (bytes) => patch(job.id, { bytes: Math.min(job.file.size, bytes) }),
          });
          patch(job.id, { status: "READY", bytes: job.file.size });
        } catch (error) {
          patch(job.id, {
            status: controller.signal.aborted ? "PENDING" : "ERROR",
            bytes: 0,
            error: controller.signal.aborted ? undefined : error,
          });
        }
      }
    } finally {
      current.current = null;
      setRunning(false);
    }
  }

  return (
    <section className="max-w-2xl space-y-4">
      <Button asChild variant="link" className="px-0">
        <Link to={base}>{t("common.back")}</Link>
      </Button>
      <h1 className="text-2xl font-semibold">{t("uploads.title")}</h1>
      <Feedback error={media.error ?? storage.error} />
      <FormField id="upload-storage" label={t("nav.storage")}>
        <SelectField
          id="upload-storage"
          value={storageId}
          disabled={running}
          onValueChange={setStorageId}
        >
          <SelectItem value={EMPTY_SELECT_VALUE}>{t("imports.selectStorage")}</SelectItem>
          {storage.data?.data.items.map((entry) => (
            <SelectItem key={entry.id} value={entry.id}>
              {entry.name}
            </SelectItem>
          ))}
        </SelectField>
      </FormField>
      <FormField id="upload-folder" label={t("storage.prefix")}>
        <Input
          id="upload-folder"
          disabled={running}
          value={folder}
          onChange={(event) => setFolder(event.target.value)}
        />
      </FormField>
      {item?.type === "SERIES" ? (
        <FormField id="upload-episode" label={t("catalog.episodes")}>
          <SelectField
            id="upload-episode"
            disabled={running}
            value={episodeId}
            onValueChange={setEpisode}
          >
            <SelectItem value={EMPTY_SELECT_VALUE}>{t("uploads.episode")}</SelectItem>
            {item.seasons.map((season) => (
              <SelectGroup key={season.id}>
                <SelectLabel>{t("catalog.season", { number: season.number })}</SelectLabel>
                {season.episodes.map((episode) => (
                  <SelectItem key={episode.id} value={episode.id}>
                    {t("catalog.episode", { number: episode.number })}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectField>
        </FormField>
      ) : null}
      <div
        className="surface-panel space-y-2 rounded-lg border border-dashed bg-card p-4"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          append(Array.from(event.dataTransfer.files));
        }}
      >
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Upload className="size-4" aria-hidden="true" />
          {t("uploads.drop")}
        </p>
        <Input
          type="file"
          multiple
          disabled={running}
          accept=".mp4,.m4v,.mov,.webm,.mkv"
          aria-label={t("uploads.title")}
          onChange={(event) => {
            append(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
      </div>
      {total ? (
        <Progress aria-label={t("uploads.total")} className="h-2" max={total} value={loaded} />
      ) : null}
      <ul className="divide-y">
        {jobs.map((job) => (
          <li key={job.id} className="space-y-1 py-2 text-sm">
            <p className="break-all">
              {job.file.name}{" "}
              <span className="text-muted-foreground">{t(`status.${job.status}`)}</span>
            </p>
            <Progress
              aria-label={job.file.name}
              className="h-1"
              max={job.file.size || 1}
              value={job.bytes}
            />
            <Feedback error={job.error} />
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Button
          type="button"
          disabled={
            running ||
            !storageId ||
            !item ||
            (item.type === "SERIES" && !episodeId) ||
            !jobs.some(({ status }) => status !== "READY")
          }
          onClick={() => void run()}
        >
          {t("uploads.submit")}
        </Button>
        {running ? (
          <Button variant="outline" type="button" onClick={() => current.current?.abort()}>
            {t("player.cancel")}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
