import { Link, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Feedback } from "@/components/shared/feedback";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { useFetchImport } from "@/features/imports/hooks/use-imports";

export function ImportDetailsPage() {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const query = useFetchImport(id);
  return (
    <section className="min-w-0 space-y-6">
      <AdminPageHeader
        title={t("nav.imports")}
        description={t("adminUi.ingestDetailsHelp", {
          defaultValue:
            "Review each source file and its import status. File errors appear beside the affected item.",
        })}
        actions={
          <Button asChild variant="outline">
            <Link to="/admin/media/imports">{t("common.back")}</Link>
          </Button>
        }
      />
      <AdminQueryState
        query={query}
        empty={query.data?.data.items.length === 0}
        emptyDescription={t("adminUi.ingestNoItems", {
          defaultValue:
            "This import has no files to display. Return to import history to choose another import.",
        })}
      />
      {query.data?.data.items.length ? (
        <AdminSection title={t("adminUi.ingestFileResults", { defaultValue: "File results" })}>
          <ul className="divide-y divide-border">
            {query.data.data.items.map((item) => (
              <li key={item.id} className="space-y-3 py-4 first:pt-0">
                <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:gap-6">
                  <p className="min-w-0 break-all text-sm font-medium">{item.key}</p>
                  <span className="shrink-0 rounded-md bg-secondary px-2 py-1 text-xs font-medium">
                    {t(`status.${item.status}`)}
                  </span>
                </div>
                <Feedback error={item.error ? new Error(item.error) : null} />
              </li>
            ))}
          </ul>
        </AdminSection>
      ) : null}
    </section>
  );
}
