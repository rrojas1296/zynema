import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AdminSearchField } from "@/features/admin/components/admin-search-field";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { SelectItem } from "@/components/ui/select";
import { SelectField, EMPTY_SELECT_VALUE } from "@/components/shared/select-field";
import { Pagination } from "@/components/shared/pagination";
import {
  useFetchAdminMedia,
  useFetchAdminMediaDetails,
} from "@/features/admin/hooks/use-admin-data";
import { useDebounce } from "@/hooks/use-debounce";
import type { MediaType } from "@/features/catalog/types/catalog.types";

export function MediaTargetPicker({
  type,
  value,
  onValueChange,
  disabled,
}: {
  type: MediaType;
  value: string;
  onValueChange: (id: string) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const records = useFetchAdminMedia(useDebounce(q), page, type);
  const selected = useFetchAdminMediaDetails(value);
  const items = records.data?.data.items ?? [];
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-3">
      <AdminSearchField
        label={t("mediaAdmin.search")}
        value={q}
        onValueChange={(value) => {
          setQ(value);
          setPage(1);
        }}
      />
      <SelectField
        disabled={disabled || records.isPending}
        aria-label={t("mediaAdmin.existing")}
        value={value}
        onValueChange={onValueChange}
      >
        <SelectItem value={EMPTY_SELECT_VALUE}>{t("mediaAdmin.chooseTarget")}</SelectItem>
        {value && selected.data && !items.some((item) => item.id === value) ? (
          <SelectItem value={value}>{selected.data.data.originalTitle}</SelectItem>
        ) : null}
        {items.map((item) => (
          <SelectItem key={item.id} value={item.id}>
            {item.originalTitle}
            {item.year ? ` · ${item.year}` : ""}
          </SelectItem>
        ))}
      </SelectField>
      <AdminQueryState
        query={records}
        empty={!items.length}
        emptyDescription={t("adminUi.ingestNoMedia", {
          defaultValue: "No matching media. Try a different search or create a new target.",
        })}
      />
      {value && selected.isError ? <AdminQueryState query={selected} /> : null}
      {value && selected.data ? (
        <p role="status" className="break-words text-sm text-muted-foreground">
          {t("adminUi.ingestSelectedMedia", {
            defaultValue: "Selected: {{name}}",
            name: selected.data.data.originalTitle,
          })}
        </p>
      ) : null}
      <Pagination page={page} pages={records.data?.data.totalPages ?? 0} change={setPage} />
    </fieldset>
  );
}
