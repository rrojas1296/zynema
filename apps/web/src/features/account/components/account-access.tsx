import { useRef, useState } from "react";
import { ChevronRight, LoaderCircle, Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { Feedback } from "@/components/shared/feedback";
import { Pagination } from "@/components/shared/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useFetchDevices,
  useFetchSessions,
  useRevokeDevice,
  useRevokeSession,
} from "@/features/account/hooks/use-account";
import type { Device } from "@/features/account/services/account-services";
import { useDebounce } from "@/hooks/use-debounce";

export function AccountAccess() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const searchInput = useRef<HTMLInputElement>(null);
  const query = useDebounce(search);
  const devices = useFetchDevices(query, page);
  const revoke = useRevokeDevice();
  const data = devices.data?.data;

  function changeSearch(value: string) {
    setSearch(value);
    setPage(1);
  }

  return (
    <section
      aria-labelledby="account-access-title"
      className="space-y-4 border-t border-border pt-6"
    >
      <div className="space-y-1">
        <h3 id="account-access-title" className="font-semibold">
          {t("accountUi.accessTitle")}
        </h3>
        <p className="max-w-prose text-sm text-muted-foreground">
          {t("accountUi.accessDescription")}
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
          aria-label={t("accountUi.searchDevices")}
          placeholder={t("accountUi.searchDevices")}
          value={search}
          onChange={(event) => changeSearch(event.target.value)}
        />
        {search ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute top-0.5 right-0.5"
            aria-label={t("accountUi.clearSearch")}
            onClick={() => {
              changeSearch("");
              searchInput.current?.focus();
            }}
          >
            <X aria-hidden="true" />
          </Button>
        ) : null}
      </div>
      <Feedback error={devices.error ?? revoke.error} />
      {devices.isError ? (
        <Button type="button" variant="outline" size="sm" onClick={() => void devices.refetch()}>
          {t("common.retry")}
        </Button>
      ) : null}
      {devices.isPending ? <AccessLoading label={t("accountUi.loadingDevices")} /> : null}
      {data && !data.items.length && !devices.isError ? (
        <p
          role="status"
          className="rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground"
        >
          {t(query ? "accountUi.noMatchingDevices" : "accountUi.noDevices")}
        </p>
      ) : null}
      {data?.items.length ? (
        <ul
          className="divide-y divide-border rounded-lg border border-border"
          aria-busy={devices.isFetching}
        >
          {data.items.map((device) => (
            <li key={device.id}>
              <AccessDevice
                device={device}
                revoking={revoke.isPending && revoke.variables === device.id}
                disabled={revoke.isPending}
                onRevoke={() => revoke.mutate(device.id)}
              />
            </li>
          ))}
        </ul>
      ) : null}
      <Pagination page={page} pages={data?.totalPages ?? 0} change={setPage} />
    </section>
  );
}

function AccessDevice({
  device,
  revoking,
  disabled,
  onRevoke,
}: {
  device: Device;
  revoking: boolean;
  disabled: boolean;
  onRevoke: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <details className="group" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="flex cursor-pointer list-none items-start gap-2 rounded-md p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <ChevronRight className="mt-0.5 size-4 shrink-0 group-open:rotate-90" aria-hidden="true" />
        <span className="min-w-0 space-y-1">
          <span className="block text-sm font-medium wrap-break-word">{device.name}</span>
          <span className="block text-xs wrap-break-word text-muted-foreground">
            {device.platform}
            {device.revokedAt ? ` · ${t("account.revoked")}` : ""}
          </span>
        </span>
      </summary>
      <div className="space-y-4 border-t border-border px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            {t("accountUi.lastSeenAt")}
            {": "}
            <time dateTime={device.lastSeenAt}>
              {new Date(device.lastSeenAt).toLocaleString(i18n.language)}
            </time>
          </p>
          {!device.revokedAt ? (
            <ConfirmAction
              title={t("accountUi.revokeDevice")}
              description={t("accountUi.confirmRevokeDevice", { name: device.name })}
              onConfirm={onRevoke}
              destructive
            >
              <Button type="button" variant="outline" size="sm" disabled={disabled}>
                {revoking ? (
                  <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" />
                ) : null}
                {t("accountUi.revokeDevice")}
              </Button>
            </ConfirmAction>
          ) : null}
        </div>
        {device.revokedAt ? (
          <p className="text-sm text-muted-foreground">{t("accountUi.noSessions")}</p>
        ) : open ? (
          <DeviceSessions deviceId={device.id} disabled={disabled} />
        ) : null}
      </div>
    </details>
  );
}

function DeviceSessions({ deviceId, disabled }: { deviceId: string; disabled: boolean }) {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const sessions = useFetchSessions(deviceId, page);
  const revoke = useRevokeSession();
  const data = sessions.data?.data;
  return (
    <div className="space-y-2">
      <h4 className="text-sm font-medium">{t("account.sessions")}</h4>
      <Feedback error={sessions.error ?? revoke.error} />
      {sessions.isError ? (
        <Button type="button" variant="outline" size="sm" onClick={() => void sessions.refetch()}>
          {t("common.retry")}
        </Button>
      ) : null}
      {sessions.isPending ? <AccessLoading label={t("accountUi.loadingSessions")} /> : null}
      {data && !data.items.length && !sessions.isError ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("accountUi.noSessions")}
        </p>
      ) : null}
      {data?.items.length ? (
        <ul
          className="surface-panel divide-y divide-border rounded-md border border-border bg-card px-3"
          aria-busy={sessions.isFetching}
        >
          {data.items.map((session) => (
            <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="space-y-1.5">
                {session.current ? (
                  <p className="text-xs font-medium">{t("accountUi.currentSession")}</p>
                ) : null}
                <dl className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
                  <div>
                    <dt className="text-muted-foreground">{t("accountUi.createdAt")}</dt>
                    <dd>
                      <time dateTime={session.createdAt}>
                        {new Date(session.createdAt).toLocaleString(i18n.language)}
                      </time>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{t("accountUi.expiresAt")}</dt>
                    <dd>
                      <time dateTime={session.expiresAt}>
                        {new Date(session.expiresAt).toLocaleString(i18n.language)}
                      </time>
                    </dd>
                  </div>
                </dl>
              </div>
              <ConfirmAction
                title={t("auth.logout")}
                description={t("accountUi.confirmCloseSession")}
                destructive
                onConfirm={() =>
                  revoke.mutate(session.id, {
                    onSuccess: () => {
                      if (page > 1 && data.items.length === 1) setPage(page - 1);
                    },
                  })
                }
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-destructive"
                  disabled={disabled || revoke.isPending}
                >
                  {revoke.isPending && revoke.variables === session.id ? (
                    <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" />
                  ) : null}
                  {t("auth.logout")}
                  <span className="sr-only">
                    {" "}
                    · {new Date(session.createdAt).toLocaleString(i18n.language)}
                  </span>
                </Button>
              </ConfirmAction>
            </li>
          ))}
        </ul>
      ) : null}
      <Pagination page={page} pages={data?.totalPages ?? 0} change={setPage} />
    </div>
  );
}

function AccessLoading({ label }: { label: string }) {
  return (
    <p role="status" className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
      <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
      {label}
    </p>
  );
}
