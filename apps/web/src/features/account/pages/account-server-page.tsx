import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ArrowRightLeft, RefreshCw, Server } from "lucide-react";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { useDiscoverServer } from "@/features/connection/hooks/use-discover-server";
import { selectServerAddress, useConnectionStore } from "@/stores/connection-store";

export function AccountServerPage() {
  const { t } = useTranslation();
  const server = useDiscoverServer();
  const url = useConnectionStore(selectServerAddress);
  return (
    <section aria-labelledby="account-server-title">
      <h2 id="account-server-title" className="text-xl font-semibold tracking-tight">
        {t("account.server")}
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("accountUi.serverHint")}</p>
      <div className="mt-6">
        <Feedback error={server.error} />
      </div>
      {server.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("common.loading")}
        </p>
      ) : null}
      <div className="flex items-center gap-3 border-b border-border pb-5">
        <div className="grid size-11 shrink-0 place-items-center rounded-lg bg-secondary">
          <Server className="size-5 text-muted-foreground" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h3 className="break-words font-medium">{server.data?.name ?? t("account.server")}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{t("accountUi.selectedServer")}</p>
        </div>
      </div>
      {url ? (
        <dl className="border-b border-border py-5">
          <dt className="text-sm text-muted-foreground">{t("accountUi.serverAddress")}</dt>
          <dd className="mt-2 break-all font-mono text-sm">{url}</dd>
        </dl>
      ) : null}
      <div className="surface-panel mt-6 rounded-lg border border-border bg-card p-4">
        <p className="text-sm font-medium">{t("connect.switch")}</p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          {t("accountUi.switchServerHint")}
        </p>
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button asChild variant="outline">
          <Link to="/connect">
            <ArrowRightLeft aria-hidden="true" />
            {t("connect.switch")}
          </Link>
        </Button>
        {server.isError ? (
          <Button
            type="button"
            variant="ghost"
            disabled={server.isFetching}
            onClick={() => void server.refetch()}
          >
            <RefreshCw
              className={server.isFetching ? "animate-spin motion-reduce:animate-none" : undefined}
              aria-hidden="true"
            />
            {t("common.retry")}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
