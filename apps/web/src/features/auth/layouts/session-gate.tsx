import { Navigate, Outlet } from "react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFetchPreferences } from "@/features/account/hooks/use-account";
import { useAuthStore } from "@/stores/auth-store";
import { useSubscription } from "@/features/account/hooks/use-subscription";
import { SubscriptionNotice } from "@/features/account/components/subscription-notice";
import { SubscriptionPage } from "@/features/billing/pages/subscription-page";
import { LoadingState } from "@/components/shared/loading-state";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";

export function SessionGate({
  admin = false,
  allowPending = false,
}: {
  admin?: boolean;
  allowPending?: boolean;
}) {
  const account = useAuthStore((state) => state.session?.account);
  const { i18n } = useTranslation();
  const subscription = useSubscription();
  const current = subscription.data?.data;
  const [expiredVersion, setExpiredVersion] = useState<number | null>(null);
  const updatedAt = subscription.dataUpdatedAt;
  useEffect(() => {
    if (current?.status !== "active" || !current.expiresAt) return;
    const remaining =
      Date.parse(current.expiresAt) -
      Date.parse(current.serverNow) -
      Math.max(0, Date.now() - updatedAt);
    // Long periods are refreshed by the query before a browser timer could overflow.
    if (remaining > 2_147_483_647) return;
    const timer = setTimeout(() => setExpiredVersion(updatedAt), Math.max(0, remaining));
    return () => clearTimeout(timer);
  }, [current, updatedAt]);
  const locallyExpired =
    current?.status === "active" &&
    (expiredVersion === updatedAt ||
      (current.expiresAt !== null &&
        Date.parse(current.expiresAt) <= Date.parse(current.serverNow)));
  const restricted =
    current?.status === "expired" || current?.status === "pending" || locallyExpired;
  const { data } = useFetchPreferences(
    Boolean(account && !account.mustChangePassword && subscription.isSuccess && !restricted),
  );
  const locale = data?.data.locale;
  useEffect(() => {
    if (locale && locale !== i18n.language) void i18n.changeLanguage(locale);
  }, [i18n, locale]);
  if (!account) return <Navigate to="/login" replace />;
  if (account.mustChangePassword && !allowPending)
    return <Navigate to="/auth/change-password" replace />;
  if (admin && account.role === "USER") return <Navigate to="/profiles" replace />;
  if (!account.mustChangePassword) {
    if (restricted) return <SubscriptionPage restricted />;
    if (subscription.isPending) return <LoadingState />;
    if (subscription.isError && !subscription.data)
      return (
        <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 p-5">
          <Feedback error={subscription.error} />
          <Button disabled={subscription.isFetching} onClick={() => void subscription.refetch()}>
            {i18n.t("common.retry")}
          </Button>
        </main>
      );
  }
  return (
    <>
      {!admin && !account.mustChangePassword && subscription.data ? (
        <SubscriptionNotice subscription={subscription.data.data} />
      ) : null}
      <Outlet />
    </>
  );
}
