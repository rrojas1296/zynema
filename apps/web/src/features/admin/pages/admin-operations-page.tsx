import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { AdminSearchField } from "@/features/admin/components/admin-search-field";
import { Pagination } from "@/components/shared/pagination";
import { EMPTY_SELECT_VALUE, SelectField } from "@/components/shared/select-field";
import { SelectItem } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";
import { useFetchActivity, useFetchProcessing } from "@/features/admin/hooks/use-operations";
import { useDebounce } from "@/hooks/use-debounce";

export function AdminOperationsPage({ view }: { view: "activity" | "processing" }) {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const q = useDebounce(search);
  const activity = useFetchActivity(q, page, view === "activity", { action: action || undefined });
  const processing = useFetchProcessing(q, page, view === "processing");
  const selected = view === "activity" ? activity : processing;
  return (
    <section className="min-w-0 space-y-8">
      <AdminPageHeader
        title={t(`nav.${view}`)}
        description={
          view === "activity"
            ? t("adminUi.systemActivityDescription", {
                defaultValue: "Review recorded account and server actions in the activity log.",
              })
            : t("adminUi.systemProcessingDescription", {
                defaultValue:
                  "Review file processing status and expand available inspection details.",
              })
        }
      />
      <AdminSection
        title={
          view === "activity"
            ? t("adminUi.systemActivityLog", { defaultValue: "Activity log" })
            : t("adminUi.systemProcessingFiles", { defaultValue: "Processed files" })
        }
      >
        <div className="flex flex-wrap items-center gap-3">
          <AdminSearchField
            value={search}
            label={t("common.search")}
            onValueChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
          />
          {view === "activity" ? (
            <SelectField
              className="w-full sm:w-64"
              aria-label={t("operations.action")}
              value={action}
              onValueChange={(value) => {
                setAction(value);
                setPage(1);
              }}
            >
              <SelectItem value={EMPTY_SELECT_VALUE}>{t("operations.allActions")}</SelectItem>
              {[
                "USER_CREATED",
                "USER_UPDATED",
                "USER_PASSWORD_RESET",
                "USER_DELETED",
                "USER_RESTORED",
                "DEVICE_REVOKED",
                "IMPORT_FINISHED",
              ].map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`activity.${value}`)}
                </SelectItem>
              ))}
            </SelectField>
          ) : null}
        </div>
        <AdminQueryState
          query={selected}
          empty={selected.data?.data.items.length === 0}
          emptyDescription={t("adminUi.systemOperationsEmpty", {
            defaultValue:
              "No records match the current filters. Try another search or clear the filters.",
          })}
        />
        {!selected.isPending && !selected.isError ? (
          <ul className="divide-y divide-border">
            {view === "activity"
              ? activity.data?.data.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-4 text-sm"
                  >
                    <span className="min-w-0 break-words font-medium">
                      {t(`activity.${item.action}`, { defaultValue: item.action })}
                    </span>
                    <time className="tabular-nums text-muted-foreground" dateTime={item.createdAt}>
                      {new Date(item.createdAt).toLocaleString(i18n.language)}
                    </time>
                  </li>
                ))
              : processing.data?.data.items.map((item) => (
                  <li key={item.id} className="min-w-0 space-y-3 py-4 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <span className="min-w-0 flex-1 basis-48 break-all font-medium">
                        {item.originalName}
                      </span>
                      <span className="rounded-md bg-accent px-2 py-1 text-xs text-muted-foreground">
                        {t(`status.${item.status}`)}
                      </span>
                    </div>
                    {item.inspection ? (
                      <Collapsible>
                        <CollapsibleTrigger asChild>
                          <Button type="button" variant="ghost" size="sm" className="group">
                            <ChevronDown
                              className="size-4 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
                              aria-hidden="true"
                            />
                            {t("adminUi.systemInspectionDetails", {
                              defaultValue: "Inspection details",
                            })}
                          </Button>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <pre
                            className="surface-panel mt-3 max-h-96 overflow-auto rounded-lg bg-card p-4 text-xs leading-6"
                            tabIndex={0}
                            aria-label={t("adminUi.systemInspectionDetails", {
                              defaultValue: "Inspection details",
                            })}
                          >
                            {JSON.stringify(item.inspection, null, 2)}
                          </pre>
                        </CollapsibleContent>
                      </Collapsible>
                    ) : null}
                  </li>
                ))}
          </ul>
        ) : null}
        <Pagination page={page} pages={selected.data?.data.totalPages ?? 0} change={setPage} />
      </AdminSection>
    </section>
  );
}
