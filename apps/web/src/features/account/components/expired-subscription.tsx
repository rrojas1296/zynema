import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Feedback } from "@/components/shared/feedback";
import { useLogoutUser } from "@/features/auth/hooks/use-logout-user";
import { useAuthStore } from "@/stores/auth-store";
import { useSubscription } from "@/features/account/hooks/use-subscription";
import { SubscriptionSummary } from "./subscription-summary";

export function ExpiredSubscription() {
  const { t } = useTranslation();
  const subscription = useSubscription();
  const logout = useLogoutUser();
  const client = useQueryClient();
  const data = subscription.data?.data;
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-5 px-5 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">{t("subscription.expired")}</h1>
      <p className="text-muted-foreground">{t("subscription.contactAdmin")}</p>
      {data ? <SubscriptionSummary expiresAt={data.expiresAt} serverNow={data.serverNow} /> : null}
      <Feedback error={subscription.error} />
      <div className="flex flex-wrap gap-3">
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
              /* Expired credentials may already be rejected. */
            }
            useAuthStore.getState().clear();
            client.clear();
          }}
        >
          {t("auth.logout")}
        </Button>
      </div>
    </main>
  );
}
