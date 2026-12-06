import { useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { FormField } from "@/components/shared/form-field";
import { SelectField } from "@/components/shared/select-field";
import { SelectItem } from "@/components/ui/select";
import { ImportFormPage } from "@/features/imports/pages/import-form-page";

export function MediaImportPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const type = params.get("type") === "SERIES" ? "SERIES" : "MOVIE";
  return (
    <ImportFormPage key={`${type}-${params.get("media") ?? ""}`} type={type}>
      <FormField id="import-media-type" label={t("catalog.type")}>
        <SelectField
          id="import-media-type"
          className="w-full sm:w-52"
          value={type}
          onValueChange={(value) => setParams({ type: value }, { replace: true })}
        >
          <SelectItem value="MOVIE">{t("nav.movies")}</SelectItem>
          <SelectItem value="SERIES">{t("nav.series")}</SelectItem>
        </SelectField>
      </FormField>
    </ImportFormPage>
  );
}
