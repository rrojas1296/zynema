import { useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { usePaymentRequests } from "../hooks/use-billing";
import { PaymentHistory } from "../components/payment-history";

export function AdminPaymentsPage() {
  const { t } = useTranslation();
  const [status, setStatus] = useState("PENDING");
  const requests = usePaymentRequests(true, status);
  return (
    <section className="max-w-4xl space-y-6">
      <AdminPageHeader
        title={t("billing.reviewTitle")}
        description={t("billing.reviewHelp")}
        actions={
          <Button variant="outline" asChild>
            <Link to="/admin/payments/settings">{t("billing.settingsTitle")}</Link>
          </Button>
        }
      />
      <nav className="flex flex-wrap gap-2" aria-label={t("billing.filter")}>
        {["PENDING", "APPROVED", "REJECTED", "CANCELLED", ""].map((value) => (
          <Button
            key={value}
            size="sm"
            variant={status === value ? "default" : "outline"}
            aria-pressed={status === value}
            onClick={() => setStatus(value)}
          >
            {t(value ? `billing.status.${value}` : "billing.all")}
          </Button>
        ))}
      </nav>
      <p className="text-sm leading-6 text-muted-foreground">{t("billing.approveWarning")}</p>
      <Feedback error={requests.error} />
      {requests.isPending ? <p role="status">{t("common.loading")}</p> : null}
      {requests.isError ? (
        <Button variant="outline" onClick={() => void requests.refetch()}>
          {t("common.retry")}
        </Button>
      ) : null}
      {requests.data ? <PaymentHistory requests={requests.data} admin /> : null}
      <p className="text-xs leading-5 text-muted-foreground">{t("billing.historyLimit")}</p>
    </section>
  );
}
