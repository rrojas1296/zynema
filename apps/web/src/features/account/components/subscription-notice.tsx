import { CalendarClock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { Subscription } from "@/features/account/services/account-services";
import { remainingSubscription } from "@/features/account/utils/subscription";

export function SubscriptionNotice({ subscription }: { subscription: Subscription }) {
  const { t } = useTranslation();
  const { daysRemaining, lessThanDay } = remainingSubscription(
    subscription.expiresAt,
    new Date(subscription.serverNow).getTime(),
  );
  if (daysRemaining === null || daysRemaining > 7) return null;
  const expired = subscription.status === "expired";
  return (
    <aside
      aria-label={t("subscription.title")}
      className="border-b border-warning/40 bg-card px-4 py-3 text-sm sm:px-6"
      role="status"
    >
      <div className="mx-auto flex max-w-7xl items-start gap-3">
        <CalendarClock className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
        <div className="min-w-0 space-y-1">
          <p className="font-medium text-warning">
            {expired
              ? t("subscription.expired")
              : lessThanDay
                ? t("subscription.expiresSoon")
                : t("subscription.notice", { count: daysRemaining })}
          </p>
          <p className="text-muted-foreground">{t("subscription.contactAdmin")}</p>
          {!expired ? (
            <Link
              to="/account"
              className="inline-block underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              {t("subscription.details")}
            </Link>
          ) : null}
        </div>
      </div>
    </aside>
  );
}
