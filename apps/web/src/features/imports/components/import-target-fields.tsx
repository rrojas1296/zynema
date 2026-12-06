import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FormField } from "@/components/shared/form-field";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/shared/select-field";
import { SelectItem } from "@/components/ui/select";
import { TmdbMatches } from "@/features/imports/components/tmdb-matches";
import { inferMediaName } from "@/features/imports/utils/infer-media-name";
import type { TmdbMatch } from "@/features/imports/services/import-services";
import type { MediaType } from "@/features/catalog/types/catalog.types";
export interface ImportTarget {
  tmdbId?: number;
  title?: string;
  year?: number;
}
export function ImportTargetFields({
  fileKey,
  type,
  change,
  initial = {},
  id,
}: {
  fileKey: string;
  type: MediaType;
  initial?: ImportTarget;
  id?: string;
  change: (target: ImportTarget) => void;
}) {
  const { t } = useTranslation();
  const estimate = inferMediaName(fileKey.split("/").at(-1) ?? "");
  const [mode, setMode] = useState(initial.title ? "manual" : "tmdb");
  const [match, setMatch] = useState<Pick<TmdbMatch, "id"> | undefined>(
    initial.tmdbId ? { id: initial.tmdbId } : undefined,
  );
  const [title, setTitle] = useState(initial.title ?? estimate.title);
  const [year, setYear] = useState((initial.year ?? estimate.year)?.toString() ?? "");
  const fieldId = id ?? `target-${encodeURIComponent(fileKey)}`;
  const invalidYear =
    year !== "" && (!Number.isInteger(Number(year)) || Number(year) < 1870 || Number(year) > 2200);
  return (
    <div className="w-full min-w-0 space-y-4">
      <FormField id={fieldId} label={t("imports.metadata")}>
        <SelectField
          id={fieldId}
          value={mode}
          onValueChange={(value) => {
            setMode(value);
            change(
              value === "manual"
                ? { title, year: year ? Number(year) : undefined }
                : { tmdbId: match?.id },
            );
          }}
        >
          <SelectItem value="tmdb">TMDB</SelectItem>
          <SelectItem value="manual">{t("imports.manual")}</SelectItem>
        </SelectField>
      </FormField>
      {mode === "tmdb" ? (
        <>
          <p className="text-sm text-muted-foreground" role="status">
            {match
              ? t("adminUi.ingestMetadataSelected", {
                  defaultValue: "Selected TMDB ID: {{id}}",
                  id: match.id,
                })
              : t("mediaAdmin.chooseMetadata")}
          </p>
          <TmdbMatches
            type={type}
            initial={estimate.title}
            match={match}
            choose={(item) => {
              setMatch(item);
              change({ tmdbId: item?.id });
            }}
          />
        </>
      ) : (
        <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_7rem]">
          <FormField id={`${fieldId}-title`} label={t("catalog.title")}>
            <Input
              id={`${fieldId}-title`}
              value={title}
              required
              maxLength={300}
              onChange={(e) => {
                setTitle(e.target.value);
                change({ title: e.target.value, year: year ? Number(year) : undefined });
              }}
            />
          </FormField>
          <FormField
            id={`${fieldId}-year`}
            label={t("catalog.year")}
            error={invalidYear ? t("mediaAdmin.yearRange") : undefined}
          >
            <Input
              id={`${fieldId}-year`}
              value={year}
              aria-invalid={invalidYear}
              aria-describedby={invalidYear ? `${fieldId}-year-error` : undefined}
              type="number"
              min={1870}
              max={2200}
              onChange={(e) => {
                setYear(e.target.value);
                change({ title, year: e.target.value ? Number(e.target.value) : undefined });
              }}
            />
          </FormField>
        </div>
      )}
    </div>
  );
}
