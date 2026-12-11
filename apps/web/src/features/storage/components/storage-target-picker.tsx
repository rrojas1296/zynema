import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AdminSearchField } from "@/features/admin/components/admin-search-field";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { SelectItem } from "@/components/ui/select";
import { SelectField, EMPTY_SELECT_VALUE } from "@/components/shared/select-field";
import { Pagination } from "@/components/shared/pagination";
import { useFetchStorage, useFetchStorageDetail } from "@/features/storage/hooks/use-storage";
import { useDebounce } from "@/hooks/use-debounce";

export function StorageTargetPicker({
  id,
  value,
  onValueChange,
  disabled,
  searchable = true,
}: {
  id: string;
  value: string;
  onValueChange: (id: string) => void;
  disabled?: boolean;
  searchable?: boolean;
}) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const records = useFetchStorage(useDebounce(searchable ? q : ""), page);
  const selected = useFetchStorageDetail(value);
  const items = records.data?.data.items ?? [];
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-3">
      {searchable ? (
        <AdminSearchField
          label={t("storage.search")}
          value={q}
          onValueChange={(value) => {
            setQ(value);
            setPage(1);
          }}
        />
      ) : null}
      <SelectField id={id} disabled={disabled} value={value} onValueChange={onValueChange}>
        <SelectItem value={EMPTY_SELECT_VALUE}>{t("imports.selectStorage")}</SelectItem>
        {value && selected.data && !items.some((item) => item.id === value) ? (
          <SelectItem value={value} disabled={!selected.data.data.enabled}>
            {selected.data.data.name}
          </SelectItem>
        ) : null}
        {items.map((item) => (
          <SelectItem key={item.id} value={item.id} disabled={!item.enabled}>
            {item.name}
          </SelectItem>
        ))}
      </SelectField>
      <AdminQueryState
        query={records}
        empty={!items.length}
        emptyDescription={t("adminUi.ingestNoStorage", {
          defaultValue:
            "No storage matches this search. Try another name or configure storage first.",
        })}
      />
      {value && selected.isError ? <AdminQueryState query={selected} /> : null}
      {value && selected.data ? (
        <p role="status" className="break-words text-sm text-muted-foreground">
          {selected.data.data.enabled
            ? t("adminUi.ingestSelectedStorage", {
                defaultValue: "Selected storage: {{name}}",
                name: selected.data.data.name,
              })
            : t("adminUi.ingestDisabledStorage", {
                defaultValue: "This storage is disabled. Choose an enabled storage target.",
              })}
        </p>
      ) : null}
      <Pagination page={page} pages={records.data?.data.totalPages ?? 0} change={setPage} />
    </fieldset>
  );
}
