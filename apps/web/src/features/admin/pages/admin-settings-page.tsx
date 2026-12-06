import { useForm } from "react-hook-form";
import { LoaderCircle } from "lucide-react";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { useTranslation } from "react-i18next";
import { Navigate } from "react-router";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUpdateSettings } from "@/features/admin/hooks/use-operations";
import { useDiscoverServer } from "@/features/connection/hooks/use-discover-server";
import { useAuthStore } from "@/stores/auth-store";

export function AdminSettingsPage() {
  const { t } = useTranslation();
  const discovery = useDiscoverServer();
  const server = discovery.data;
  const update = useUpdateSettings();
  const role = useAuthStore((state) => state.session?.account.role);
  const form = useForm({
    values: {
      name: server?.name ?? "",
      description: server?.description ?? "",
      logo: server?.logo ?? "",
    },
  });
  if (role !== "ROOT") return <Navigate to="/admin" replace />;
  return (
    <section className="min-w-0 max-w-3xl space-y-8">
      <AdminPageHeader
        title={t("nav.settings")}
        description={t("adminUi.systemSettingsDescription", {
          defaultValue: "Manage the server identity shown to people connecting to your server.",
        })}
      />
      <AdminQueryState query={discovery} />
      <Feedback error={update.error} />
      {update.isSuccess ? (
        <p role="status" className="text-sm text-success">
          {t("account.saved")}
        </p>
      ) : null}
      {server && !discovery.isError ? (
        <form
          className="space-y-6"
          onSubmit={form.handleSubmit(({ name, description, logo }) =>
            update.mutate({ name, description: description || null, logo: logo || null }),
          )}
        >
          <AdminSection
            title={t("adminUi.systemServerIdentity", { defaultValue: "Server identity" })}
          >
            <div className="grid max-w-lg gap-4">
              <FormField id="settings-name" label={t("setup.name")}>
                <Input id="settings-name" required maxLength={100} {...form.register("name")} />
              </FormField>
              <FormField id="settings-desc" label={t("setup.description")}>
                <Input id="settings-desc" maxLength={500} {...form.register("description")} />
              </FormField>
              <FormField id="settings-logo" label={t("setup.logo")}>
                <Input id="settings-logo" type="url" {...form.register("logo")} />
              </FormField>
            </div>
          </AdminSection>
          <div className="border-t border-border pt-6">
            <Button type="submit" disabled={update.isPending}>
              {update.isPending ? (
                <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
              ) : null}
              {update.isPending ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        </form>
      ) : null}
      <AdminSection
        title={t("adminUi.systemPrivateConfiguration", { defaultValue: "Private configuration" })}
        description={t("admin.environmentTokens")}
      >
        <p className="max-w-prose text-sm leading-6 text-muted-foreground">
          {t("adminUi.systemEnvironmentHelp", {
            defaultValue:
              "TMDB_ACCESS_TOKEN and INSTALLATION_TOKEN are configured only in the server environment. They cannot be viewed or edited here. Restart the server after changing its environment configuration.",
          })}
        </p>
      </AdminSection>
    </section>
  );
}
