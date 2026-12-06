import { Link, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { SavedStorageExplorer } from "@/features/storage/components/saved-storage-explorer";

export function StorageExplorerPage() {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  return (
    <div className="space-y-8">
      <AdminPageHeader
        title={t("storage.browse")}
        description={t("adminUi.storageBrowseDescription", {
          defaultValue:
            "Browse folders, create directories, and scan this storage location for file changes.",
        })}
        actions={
          <Button asChild variant="outline">
            <Link to="/admin/storage">
              <ArrowLeft aria-hidden="true" />
              {t("common.back")}
            </Link>
          </Button>
        }
      />
      <div className="max-w-3xl">
        <SavedStorageExplorer key={id} id={id} />
      </div>
    </div>
  );
}
