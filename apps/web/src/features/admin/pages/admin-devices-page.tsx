import { useTranslation } from "react-i18next";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AccountDevicesPage } from "@/features/account/pages/account-devices-page";

export function AdminDevicesPage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={t("nav.devices")}
        description={t("accountUi.adminDevicesDescription")}
      />
      <AccountDevicesPage admin showHeader={false} />
    </div>
  );
}
