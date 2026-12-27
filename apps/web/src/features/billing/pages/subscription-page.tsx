import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Feedback } from "@/components/shared/feedback";
import { useAuthStore } from "@/stores/auth-store";
import { useLogoutUser } from "@/features/auth/hooks/use-logout-user";
import { useSubscription } from "@/features/account/hooks/use-subscription";
import { SubscriptionSummary } from "@/features/account/components/subscription-summary";
import { useBillingScope, useBillingSettings, usePaymentRequests } from "../hooks/use-billing";
import { PaymentForm } from "../components/payment-form";
import { PaymentHistory } from "../components/payment-history";

export function SubscriptionPage({ restricted = false }: { restricted?: boolean }) {
  const { t } = useTranslation();
  const account = useAuthStore((state) => state.session?.account);
  const scope = useBillingScope();
  const settings = useBillingSettings();
  const requests = usePaymentRequests();
  const subscription = useSubscription();
  const logout = useLogoutUser();
  const client = useQueryClient();
  const pending = subscription.data?.data.status === "pending";
  const awaitingReview = requests.data?.some((request) => request.status === "PENDING");
  const unlimited = subscription.data?.data.status === "unlimited";
  return (
    <main className="mx-auto min-h-dvh max-w-3xl space-y-8 px-5 py-10 sm:py-14">
      <header className="space-y-3">
        {!restricted ? (
          <Button asChild variant="link" className="px-0">
            <Link to="/account">{t("common.back")}</Link>
          </Button>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight">
          {t(pending ? "billing.activateTitle" : "billing.title")}
        </h1>
        <p className="break-words text-sm text-muted-foreground">
          {account?.name} · {account?.email}
        </p>
        {pending ? (
          <p className="text-sm leading-6">{t("billing.pendingActivation")}</p>
        ) : subscription.data ? (
          <SubscriptionSummary
            expiresAt={subscription.data.data.expiresAt}
            serverNow={subscription.data.data.serverNow}
          />
        ) : null}
        {restricted ? (
          <p className="text-sm leading-6 text-muted-foreground">{t("billing.restrictedHelp")}</p>
        ) : null}
      </header>
      <Feedback error={settings.error ?? requests.error ?? subscription.error} />
      {settings.isPending || requests.isPending ? <p role="status">{t("common.loading")}</p> : null}
      {settings.isError || requests.isError ? (
        <Button
          variant="outline"
          onClick={() => {
            void settings.refetch();
            void requests.refetch();
          }}
        >
          {t("common.retry")}
        </Button>
      ) : null}
      {awaitingReview ? (
        <section
          className="surface-panel rounded-xl border border-border bg-card p-5"
          aria-live="polite"
        >
          <h2 className="font-medium">{t("billing.status.PENDING")}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("billing.pendingHelp")}</p>
        </section>
      ) : null}
      {settings.isSuccess && settings.data && requests.isSuccess && !awaitingReview ? (
        settings.data.enabled &&
        settings.data.plans.some((plan) => plan.enabled) &&
        settings.data.methods.length > 0 &&
        !unlimited ? (
          <section className="space-y-5">
            <h2 className="text-lg font-semibold">{t("billing.newRequest")}</h2>
            <PaymentForm key={JSON.stringify(scope)} settings={settings.data} />
          </section>
        ) : (
          <p className="rounded-lg border border-border p-4 text-sm leading-6 text-muted-foreground">
            {t(unlimited ? "billing.unlimitedHelp" : "billing.disabled")}
          </p>
        )
      ) : null}
      <section aria-labelledby="payment-history-title">
        <h2 id="payment-history-title" className="text-lg font-semibold">
          {t("billing.history")}
        </h2>
        {requests.data ? <PaymentHistory requests={requests.data} /> : null}
      </section>
      {restricted ? (
        <footer className="flex flex-wrap gap-3 border-t border-border pt-6">
          <Button disabled={subscription.isFetching} onClick={() => void subscription.refetch()}>
            {t("subscription.checkAgain")}
          </Button>
          <Button
            variant="outline"
            disabled={logout.isPending}
            onClick={async () => {
              try {
                await logout.mutateAsync();
              } catch {
                /* The local session can still be closed. */
              }
              useAuthStore.getState().clear();
              client.clear();
            }}
          >
            {t("auth.logout")}
          </Button>
        </footer>
      ) : null}
    </main>
  );
}
