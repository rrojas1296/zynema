import { useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { AdminSearchField } from "@/features/admin/components/admin-search-field";
import { Pagination } from "@/components/shared/pagination";
import { useFetchUsers } from "@/features/admin/hooks/use-admin-data";
import { useDebounce } from "@/hooks/use-debounce";
import { SubscriptionSummary } from "@/features/account/components/subscription-summary";

export function AdminUsersPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const users = useFetchUsers(useDebounce(search), page);
  const data = users.data?.data;
  return (
    <section className="min-w-0 space-y-8">
      <AdminPageHeader
        title={t("nav.users")}
        description={t("adminUi.userListDescription", {
          defaultValue: "Manage accounts, access permissions, and usage limits.",
        })}
        actions={
          <Button asChild>
            <Link to="/admin/users/new">{t("users.add")}</Link>
          </Button>
        }
      />
      <AdminSection title={t("adminUi.userDirectory", { defaultValue: "Account directory" })}>
        <AdminSearchField
          value={search}
          label={t("common.search")}
          onValueChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />
        <AdminQueryState
          query={users}
          empty={data?.items.length === 0}
          emptyDescription={t("adminUi.userEmpty", {
            defaultValue: "No accounts match this search. Try another name or clear the search.",
          })}
        />
        {!users.isPending && !users.isError ? (
          <ul className="divide-y divide-border">
            {data?.items.map((user) => (
              <li
                key={user.id}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4 text-sm"
              >
                <div className="min-w-0 flex-1 basis-48">
                  <p className="break-words font-medium">{user.name}</p>
                  <p className="break-all text-muted-foreground">{user.email}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {user.activationPending ? (
                    <span className="text-warning">{t("billing.pendingActivation")}</span>
                  ) : (
                    <SubscriptionSummary expiresAt={user.expiresAt ?? null} compact />
                  )}
                  <span className="text-muted-foreground">{t(`users.${user.role}`)}</span>
                  {user.suspended ? (
                    <span className="text-warning">{t("users.suspended")}</span>
                  ) : null}
                  <Button asChild variant="outline" size="sm">
                    <Link
                      to={`/admin/users/${user.id}/edit`}
                      aria-label={t("adminUi.userEditNamed", {
                        defaultValue: "Edit {{name}}",
                        name: user.name,
                      })}
                    >
                      {t("users.edit")}
                    </Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        <Pagination page={page} pages={data?.totalPages ?? 0} change={setPage} />
      </AdminSection>
    </section>
  );
}
