import { useRef, useState } from "react";
import { KeyRound, LoaderCircle, Monitor, Search, ShieldCheck, X } from "lucide-react";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/shared/pagination";
import { useDebounce } from "@/hooks/use-debounce";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { useFetchSessions, useRevokeSession } from "@/features/account/hooks/use-account";

export function AccountSecurityPage() {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const debouncedSearch = useDebounce(q);
  const sessions = useFetchSessions(page, debouncedSearch);
  const revoke = useRevokeSession();
  return (
    <section className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <ShieldCheck className="size-5 text-muted-foreground" aria-hidden="true" />
            {t("account.security")}
          </h2>
          <p className="max-w-prose text-sm text-muted-foreground">
            {t("accountUi.securityDescription", {
              defaultValue: "Manage your password and review access to your account.",
            })}
          </p>
        </div>
        <Button asChild variant="outline" className="self-start">
          <Link to="/account/security/password">
            <KeyRound aria-hidden="true" />
            {t("auth.change")}
          </Link>
        </Button>
      </header>
      <div className="space-y-4 border-t border-border pt-6">
        <div className="space-y-1">
          <h3 className="font-semibold">{t("account.sessions")}</h3>
          <p className="max-w-prose text-sm text-muted-foreground">
            {t("accountUi.sessionsDescription", {
              defaultValue:
                "Review session dates and revoke access you no longer recognize or need.",
            })}
          </p>
        </div>
        <div className="relative max-w-md">
          <Search
            className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            ref={searchInput}
            type="search"
            className="pr-12 pl-9 [&::-webkit-search-cancel-button]:appearance-none"
            aria-label={t("accountUi.searchSessions", { defaultValue: "Search sessions" })}
            placeholder={t("accountUi.searchSessions", { defaultValue: "Search sessions" })}
            value={q}
            onChange={(event) => {
              setQ(event.target.value);
              setPage(1);
            }}
          />
          {q ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute top-0.5 right-0.5"
              aria-label={t("accountUi.clearSearch", { defaultValue: "Clear search" })}
              onClick={() => {
                setQ("");
                setPage(1);
                searchInput.current?.focus();
              }}
            >
              <X aria-hidden="true" />
            </Button>
          ) : null}
        </div>
        <Feedback error={sessions.error} />
        <Feedback error={revoke.error} />
        {sessions.isError ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted-foreground">
              {t("accountUi.sessionsError", {
                defaultValue: "Sessions could not be loaded. Try again.",
              })}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sessions.isFetching}
              onClick={() => void sessions.refetch()}
            >
              {t("common.retry")}
            </Button>
          </div>
        ) : null}
        {sessions.isFetching ? (
          <p role="status" className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
            <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
            {t("accountUi.loadingSessions", { defaultValue: "Loading sessions…" })}
          </p>
        ) : null}
        {!sessions.isPending && !sessions.isError && sessions.data?.data.items.length === 0 ? (
          <p
            role="status"
            className="rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground"
          >
            {debouncedSearch
              ? t("accountUi.noMatchingSessions", {
                  defaultValue:
                    "No sessions match your search. Try another device name or clear the search.",
                })
              : t("accountUi.noSessions", { defaultValue: "No sessions to display." })}
          </p>
        ) : null}
        <ul className="divide-y divide-border" aria-busy={sessions.isFetching}>
          {sessions.data?.data.items.map((entry) => {
            const isRevoking = revoke.isPending && revoke.variables === entry.id;
            return (
              <li
                key={entry.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <Monitor
                    className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-2">
                    <p className="text-sm font-medium break-words">{entry.device.name}</p>
                    <dl className="flex flex-wrap gap-x-6 gap-y-2 text-xs">
                      <div>
                        <dt className="text-muted-foreground">
                          {t("accountUi.createdAt", { defaultValue: "Created" })}
                        </dt>
                        <dd className="mt-1 tabular-nums">
                          <time dateTime={entry.createdAt}>
                            {new Date(entry.createdAt).toLocaleString(i18n.language)}
                          </time>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">
                          {t("accountUi.expiresAt", { defaultValue: "Expires" })}
                        </dt>
                        <dd className="mt-1 tabular-nums">
                          <time dateTime={entry.expiresAt}>
                            {new Date(entry.expiresAt).toLocaleString(i18n.language)}
                          </time>
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
                <ConfirmAction
                  title={t("account.revoke")}
                  description={t("account.confirmRevoke")}
                  onConfirm={() => revoke.mutate(entry.id)}
                  destructive
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="self-start sm:self-center"
                    disabled={revoke.isPending}
                  >
                    {isRevoking ? (
                      <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" />
                    ) : null}
                    {isRevoking
                      ? t("accountUi.revokingSession", { defaultValue: "Revoking session…" })
                      : t("account.revoke")}
                    <span className="sr-only"> · {entry.device.name}</span>
                  </Button>
                </ConfirmAction>
              </li>
            );
          })}
        </ul>
        <Pagination page={page} pages={sessions.data?.data.totalPages ?? 0} change={setPage} />
      </div>
    </section>
  );
}
