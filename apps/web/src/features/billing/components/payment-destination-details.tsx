import { useTranslation } from "react-i18next";
import type { PaymentDestination } from "../services/billing-service";

export function PaymentDestinationDetails({ destination }: { destination?: PaymentDestination }) {
  const { t } = useTranslation();
  if (!destination)
    return <p className="text-sm text-muted-foreground">{t("billing.noDestination")}</p>;
  return (
    <section
      className="space-y-3 rounded-lg border border-border p-4"
      aria-label={t("billing.paymentDestination")}
    >
      <h3 className="font-medium">
        {t("billing.paymentDestination")} · {t(`billing.methods.${destination.method}`)}
      </h3>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">{t("billing.recipient")}</dt>
          <dd className="break-words">{destination.holder}</dd>
        </div>
        {destination.method === "TRANSFER" ? (
          <>
            <div>
              <dt className="text-muted-foreground">{t("billing.bank")}</dt>
              <dd className="break-words">{destination.bank}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted-foreground">{t("billing.bankAccount")}</dt>
              <dd className="break-all tabular-nums">{destination.account}</dd>
            </div>
          </>
        ) : (
          <div>
            <dt className="text-muted-foreground">{t("billing.phone")}</dt>
            <dd className="tabular-nums">{destination.phone}</dd>
          </div>
        )}
      </dl>
      <p className="text-sm leading-6 text-muted-foreground">{t("billing.externalPayment")}</p>
    </section>
  );
}
