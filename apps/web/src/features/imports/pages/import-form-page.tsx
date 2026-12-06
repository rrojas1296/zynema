import { useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/shared/select-field";
import { SelectItem } from "@/components/ui/select";
import type { MediaType } from "@/features/catalog/types/catalog.types";
import { ImportTargetFields } from "@/features/imports/components/import-target-fields";
import type { ImportTarget } from "@/features/imports/components/import-target-fields";
import { MediaTargetPicker } from "@/features/admin/components/media-target-picker";
import { useImportMedia } from "@/features/imports/hooks/use-imports";
import { inferMediaName } from "@/features/imports/utils/infer-media-name";
import { SavedStorageExplorer } from "@/features/storage/components/saved-storage-explorer";
import { StorageTargetPicker } from "@/features/storage/components/storage-target-picker";

interface Selected extends ImportTarget {
  key: string;
  season?: number;
  episode?: number;
}

export function ImportFormPage({ type, children }: { type: MediaType; children?: ReactNode }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [mode, setMode] = useState(params.get("media") ? "existing" : "new");
  const [mediaId, setMediaId] = useState(params.get("media") ?? "");
  const [series, setSeries] = useState<ImportTarget>({});
  const run = useImportMedia();
  const [storageId, setStorageId] = useState("");
  const [files, setFiles] = useState<Selected[]>([]);
  const [failure, setFailure] = useState<unknown>(null);
  const valid =
    files.length > 0 &&
    Boolean(storageId) &&
    (mode === "existing"
      ? Boolean(mediaId)
      : type === "SERIES"
        ? Boolean(series.tmdbId || series.title?.trim())
        : files.every((file) => file.tmdbId || file.title?.trim())) &&
    (type === "MOVIE" ||
      files.every(
        ({ season, episode }) =>
          season !== undefined &&
          episode !== undefined &&
          Number.isInteger(season) &&
          Number.isInteger(episode) &&
          season >= 0 &&
          season <= 999 &&
          episode > 0 &&
          episode <= 9999,
      ));
  return (
    <section className="min-w-0 max-w-5xl space-y-6">
      <Button asChild variant="link" className="px-0">
        <Link to="/admin/media">{t("nav.media")}</Link>
      </Button>
      <AdminPageHeader
        title={t("mediaAdmin.importStorage")}
        description={t("mediaAdmin.importHelp")}
      />
      <Feedback error={failure ?? run.error} />
      <form
        className="grid gap-5"
        onSubmit={async (event) => {
          event.preventDefault();
          setFailure(null);
          if (!valid) {
            setFailure(new Error("VALIDATION_FAILED"));
            return;
          }
          const result = await run
            .mutateAsync({
              type,
              storageId,
              files: files.map((file) =>
                mode === "existing" || type === "SERIES"
                  ? { key: file.key, season: file.season, episode: file.episode }
                  : file,
              ),
              ...(mode === "existing" ? { mediaId } : type === "SERIES" ? series : {}),
            })
            .catch(() => null);
          if (result) await navigate(`/admin/media/imports/${result.data.id}`, { replace: true });
        }}
      >
        <fieldset disabled={run.isPending} className="min-w-0 space-y-8">
          <AdminSection
            title={t("adminUi.ingestImportTarget", { defaultValue: "1. Choose the media target" })}
            description={t("adminUi.ingestImportTargetHelp", {
              defaultValue:
                "Create new media or attach files to an existing title. Series share one target; each episode is assigned below.",
            })}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              {children}
              <FormField id="import-target-mode" label={t("imports.metadata")}>
                <SelectField
                  id="import-target-mode"
                  disabled={run.isPending}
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
            </div>
            {mode === "existing" ? (
              <MediaTargetPicker
                type={type}
                value={mediaId}
                onValueChange={setMediaId}
                disabled={run.isPending}
              />
            ) : type === "SERIES" ? (
              <ImportTargetFields
                fileKey={files[0]?.key ?? ""}
                initial={series}
                type="SERIES"
                change={setSeries}
              />
            ) : null}
          </AdminSection>
          <AdminSection
            title={t("adminUi.ingestImportSource", { defaultValue: "2. Select source files" })}
            description={t("adminUi.ingestImportSourceHelp", {
              defaultValue:
                "Choose storage, then select up to five files in the explorer. Select a file again to remove it.",
            })}
          >
            <FormField id="import-storage" label={t("nav.storage")}>
              <StorageTargetPicker
                id="import-storage"
                disabled={run.isPending}
                value={storageId}
                onValueChange={(value) => {
                  setStorageId(value);
                  setFiles([]);
                }}
              />
            </FormField>
            {storageId ? (
              <SavedStorageExplorer
                key={storageId}
                id={storageId}
                selected={files.map(({ key }) => key)}
                onFile={({ key, name }) => {
                  if (run.isPending) return;
                  if (files.some((item) => item.key === key))
                    setFiles(files.filter((item) => item.key !== key));
                  else if (files.length < 5) {
                    const parsed = inferMediaName(name);
                    setFiles([
                      ...files,
                      {
                        key,
                        ...(type === "SERIES"
                          ? { season: parsed.season, episode: parsed.episode }
                          : {}),
                      },
                    ]);
                  } else setFailure(new Error("IMPORT_LIMIT"));
                }}
              />
            ) : (
              <p className="rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">
                {t("adminUi.ingestChooseSource", {
                  defaultValue: "Choose a storage target to browse its files.",
                })}
              </p>
            )}
            <p role="status" className="text-sm text-muted-foreground">
              {t("adminUi.ingestImportSelection", {
                defaultValue: "{{selected}} / 5 files selected",
                selected: files.length,
              })}
            </p>
          </AdminSection>
          <AdminSection
            title={t("adminUi.ingestImportAssignments", {
              defaultValue: "3. Review file assignments",
            })}
            description={t("adminUi.ingestImportAssignmentsHelp", {
              defaultValue:
                "Check each file before importing. New movies need their own metadata; series files need a season and episode number.",
            })}
          >
            {files.length ? (
              <ul className="divide-y divide-border">
                {files.map((file, index) => (
                  <li key={file.key} className="space-y-4 py-5 first:pt-0">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 break-all text-sm font-medium">{file.key}</p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="shrink-0"
                        aria-label={`${t("common.remove")}: ${file.key}`}
                        onClick={() =>
                          setFiles((current) => current.filter((item) => item.key !== file.key))
                        }
                      >
                        <X aria-hidden="true" />
                      </Button>
                    </div>
                    {type === "SERIES" ? (
                      <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
                        {(["season", "episode"] as const).map((name) => (
                          <FormField
                            key={name}
                            id={`${index}-${name}`}
                            label={t(`imports.${name}`)}
                          >
                            <Input
                              id={`${index}-${name}`}
                              className="w-full"
                              type="number"
                              required
                              min={name === "season" ? 0 : 1}
                              max={name === "season" ? 999 : 9999}
                              value={file[name] ?? ""}
                              onChange={(event) => {
                                const number = event.target.value
                                  ? Number(event.target.value)
                                  : undefined;
                                setFiles(
                                  files.map((item) =>
                                    item.key === file.key ? { ...item, [name]: number } : item,
                                  ),
                                );
                              }}
                            />
                          </FormField>
                        ))}
                      </div>
                    ) : null}
                    {mode === "new" && type === "MOVIE" ? (
                      <ImportTargetFields
                        fileKey={file.key}
                        initial={file}
                        type={type}
                        change={(target) =>
                          setFiles((current) =>
                            current.map((item) =>
                              item.key === file.key ? { key: item.key, ...target } : item,
                            ),
                          )
                        }
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("adminUi.ingestNoAssignments", {
                  defaultValue: "Select source files above to configure their assignments.",
                })}
              </p>
            )}
          </AdminSection>
        </fieldset>
        <div className="flex flex-col items-start gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p role="status" className="max-w-prose text-sm text-muted-foreground">
            {run.isPending
              ? t("adminUi.ingestImportPending", {
                  defaultValue:
                    "Creating your import. Keep this page open until the result appears.",
                })
              : valid
                ? t("adminUi.ingestImportReady", {
                    defaultValue: "Assignments complete. Ready to import the selected files.",
                  })
                : t("adminUi.ingestImportIncomplete", {
                    defaultValue:
                      "Choose storage and files, then complete the media and episode assignments to continue.",
                  })}
          </p>
          <Button type="submit" className="shrink-0" disabled={!valid || run.isPending}>
            {t(run.isPending ? "imports.processing" : "imports.confirm")}
          </Button>
        </div>
      </form>
    </section>
  );
}
