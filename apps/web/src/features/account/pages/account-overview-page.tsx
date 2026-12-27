import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, SlidersHorizontal, ShieldCheck, UsersRound } from "lucide-react";
import { useAuthStore } from "@/stores/auth-store";
import { useDiscoverServer } from "@/features/connection/hooks/use-discover-server";
import { useSubscription } from "@/features/account/hooks/use-subscription";
import { SubscriptionSummary } from "@/features/account/components/subscription-summary";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";

const shortcuts = [
  ["/account/preferences", "account.preferences", "accountUi.preferencesHint", SlidersHorizontal],
  ["/account/security", "account.security", "accountUi.securityHint", ShieldCheck],
  ["/account/profiles", "nav.profiles", "accountUi.profilesHint", UsersRound],
] as const;

export function AccountOverviewPage() {
  const { t } = useTranslation();
  const account = useAuthStore((state) => state.session?.account);
  const server = useDiscoverServer();
  const subscription = useSubscription();
  return (
    <section aria-labelledby="account-overview-title">
      <h2 id="account-overview-title" className="text-xl font-semibold tracking-tight">
        {t("accountUi.overview")}
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("accountUi.overviewHint")}</p>
      <dl className="mt-6 divide-y divide-border border-y border-border text-sm">
        {[
          [t("common.name"), account?.name],
          [t("auth.email"), account?.email],
          [t("account.server"), server.data?.name],
        ].map(([label, value]) => (
          <div key={label} className="grid gap-1 py-4 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words font-medium">{value ?? "—"}</dd>
          </div>
        ))}
      </dl>
      <section className="mt-8 space-y-3" aria-labelledby="account-subscription-title">
        <h3 id="account-subscription-title" className="text-base font-medium">
          {t("subscription.title")}
        </h3>
        {subscription.isPending ? (
          <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
        ) : null}
        <Feedback error={subscription.error} />
        {subscription.data ? (
          <SubscriptionSummary
            expiresAt={subscription.data.data.expiresAt}
            serverNow={subscription.data.data.serverNow}
          />
        ) : null}
        <Button asChild variant="outline">
          <Link to="/subscription">{t("billing.title")}</Link>
        </Button>
        {subscription.isError ? (
          <Button variant="outline" onClick={() => void subscription.refetch()}>
            {t("common.retry")}
          </Button>
        ) : null}
      </section>
      <h3 className="mt-8 mb-2 text-base font-medium">{t("accountUi.quickAccess")}</h3>
      <ul className="divide-y divide-border">
        {shortcuts.map(([path, title, hint, Icon]) => (
          <li key={path}>
            <Link
              to={path}
              className="group -mx-3 flex items-center gap-3 rounded-md px-3 py-4 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{t(title)}</p>
                <p className="mt-1 text-sm leading-5 text-muted-foreground">{t(hint)}</p>
              </div>
              <ArrowUpRight
                className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
