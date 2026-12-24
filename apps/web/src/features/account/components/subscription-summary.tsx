import { useTranslation } from "react-i18next";
import { remainingSubscription } from "@/features/account/utils/subscription";

export function SubscriptionSummary({
  expiresAt,
  serverNow,
  compact = false,
}: {
  expiresAt: string | null;
  serverNow?: string;
  compact?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { status, daysRemaining, lessThanDay } = remainingSubscription(
    expiresAt,
    serverNow ? new Date(serverNow).getTime() : undefined,
  );
  const warning = status === "expired" || (daysRemaining !== null && daysRemaining <= 7);
  const label =
    status === "unlimited"
      ? t("subscription.unlimited")
      : status === "expired"
        ? t("subscription.expired")
        : lessThanDay
          ? t("subscription.lessThanDay")
          : t("subscription.daysLeft", { count: daysRemaining ?? 0 });
  return (
    <div className={compact ? "text-sm" : "space-y-1 text-sm"} aria-label={t("subscription.title")}>
      <p className={warning ? "font-medium text-warning" : "font-medium"}>{label}</p>
      {expiresAt ? (
        <p className="text-xs leading-5 text-muted-foreground">
          {t("subscription.expires")}{" "}
          <time dateTime={expiresAt}>
            {new Date(expiresAt).toLocaleDateString(i18n.language, { timeZone: "UTC" })}
          </time>
        </p>
      ) : null}
    </div>
  );
}
