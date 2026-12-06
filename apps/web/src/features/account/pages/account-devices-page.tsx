import { useRef, useState } from "react";
import { LoaderCircle, Monitor, Search, X } from "lucide-react";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { Pagination } from "@/components/shared/pagination";
import { useTranslation } from "react-i18next";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useFetchDevices, useRevokeDevice } from "@/features/account/hooks/use-account";
import { useDebounce } from "@/hooks/use-debounce";

export function AccountDevicesPage({
  admin = false,
  showHeader = true,
}: {
  admin?: boolean;
  showHeader?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const searchInput = useRef<HTMLInputElement>(null);
  const debouncedSearch = useDebounce(search);
  const devices = useFetchDevices(debouncedSearch, page, admin);
  const revoke = useRevokeDevice(admin);
  const data = devices.data?.data;
  return (
    <section className="space-y-6">
      {showHeader ? (
        <header className="space-y-2">
          <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <Monitor className="size-5 text-muted-foreground" aria-hidden="true" />
            {t("nav.devices")}
          </h2>
          <p className="max-w-prose text-sm text-muted-foreground">
            {admin
              ? t("accountUi.adminDevicesDescription", {
                  defaultValue: "Review devices and their account owners, or revoke device access.",
                })
              : t("accountUi.devicesDescription", {
                  defaultValue:
                    "Review devices that have accessed your account and revoke access you no longer need.",
                })}
          </p>
        </header>
      ) : null}
      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          ref={searchInput}
          type="search"
          className="pr-12 pl-9 [&::-webkit-search-cancel-button]:appearance-none"
          aria-label={t("accountUi.searchDevices", { defaultValue: "Search devices" })}
          placeholder={t("accountUi.searchDevices", { defaultValue: "Search devices" })}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        {search ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute top-0.5 right-0.5"
            aria-label={t("accountUi.clearSearch", { defaultValue: "Clear search" })}
            onClick={() => {
              setSearch("");
              setPage(1);
              searchInput.current?.focus();
            }}
          >
            <X aria-hidden="true" />
          </Button>
        ) : null}
      </div>
      <Feedback error={devices.error} />
      <Feedback error={revoke.error} />
      {devices.isError ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-muted-foreground">
            {t("accountUi.devicesError", {
              defaultValue: "Devices could not be loaded. Try again.",
            })}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={devices.isFetching}
            onClick={() => void devices.refetch()}
          >
            {t("common.retry")}
          </Button>
        </div>
      ) : null}
      {devices.isFetching ? (
        <p role="status" className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
          {t("accountUi.loadingDevices", { defaultValue: "Loading devices…" })}
        </p>
      ) : null}
      {!devices.isPending && !devices.isError && data?.items.length === 0 ? (
        <p
          role="status"
          className="rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground"
        >
          {debouncedSearch
            ? t("accountUi.noMatchingDevices", {
                defaultValue: "No devices match your search. Try another search or clear it.",
              })
            : t("accountUi.noDevices", { defaultValue: "No devices to display." })}
        </p>
      ) : null}
      <ul className="divide-y divide-border border-t border-border" aria-busy={devices.isFetching}>
        {data?.items.map((device) => {
          const isRevoking = revoke.isPending && revoke.variables === device.id;
          return (
            <li
              key={device.id}
              className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <Monitor
                  className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-medium break-words">{device.name}</p>
                  {device.user ? (
                    <p className="text-sm break-words text-muted-foreground">
                      {device.user.name} · {device.user.email}
                    </p>
                  ) : null}
                  <p className="text-xs break-words text-muted-foreground">{device.platform}</p>
                  <dl className="pt-1 text-xs">
                    <div className="flex flex-wrap gap-x-2 gap-y-1">
                      <dt className="text-muted-foreground">
                        {t("accountUi.lastSeenAt", { defaultValue: "Last seen" })}
                      </dt>
                      <dd className="tabular-nums">
                        <time dateTime={device.lastSeenAt}>
                          {new Date(device.lastSeenAt).toLocaleString(i18n.language)}
                        </time>
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
              <ConfirmAction
                title={t("account.revoke")}
                description={t("account.confirmRevoke")}
                onConfirm={() => revoke.mutate(device.id)}
                destructive
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="self-start sm:self-center"
                  disabled={Boolean(device.revokedAt) || revoke.isPending}
                >
                  {isRevoking ? (
                    <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" />
                  ) : null}
                  {isRevoking
                    ? t("accountUi.revokingDevice", { defaultValue: "Revoking device…" })
                    : t(device.revokedAt ? "account.revoked" : "account.revoke")}
                  <span className="sr-only"> · {device.name}</span>
                </Button>
              </ConfirmAction>
            </li>
          );
        })}
      </ul>
      <Pagination page={page} pages={data?.totalPages ?? 0} change={setPage} />
    </section>
  );
}
