import { useForm } from "react-hook-form";
import { ArrowLeft, FolderOpen, LoaderCircle } from "lucide-react";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { ControlledCheckbox } from "@/components/shared/controlled-checkbox";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import {
  useFetchStorageDetail,
  useRemoveStorage,
  useUpdateStorage,
} from "@/features/storage/hooks/use-storage";

export function StorageEditPage() {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const current = useFetchStorageDetail(id);
  const update = useUpdateStorage();
  const remove = useRemoveStorage();
  const busy = update.isPending || remove.isPending;
  const form = useForm({
    values: { name: current.data?.data.name ?? "", enabled: current.data?.data.enabled ?? false },
  });
  return (
    <div className="space-y-8">
      <AdminPageHeader
        title={t("adminUi.storageEditTitle", { defaultValue: "Edit storage" })}
        description={t("adminUi.storageEditDescription", {
          defaultValue: "Update this location’s name and availability, or remove its connection.",
        })}
        actions={
          <Button asChild variant="outline">
            <Link to="/admin/storage">
              <ArrowLeft aria-hidden="true" />
              {t("common.back")}
            </Link>
          </Button>
        }
      />
      <AdminQueryState query={current} />
      <Feedback error={update.error ?? remove.error} />
      {current.data && !current.isError ? (
        <div className="max-w-2xl space-y-8">
          <form
            className="space-y-6"
            aria-busy={update.isPending}
            onSubmit={form.handleSubmit((body) => {
              update.mutate({ id, body }, { onSuccess: () => void navigate("/admin/storage") });
            })}
          >
            <AdminSection
              title={t("adminUi.storageSettings", { defaultValue: "Location settings" })}
              actions={
                <Button asChild size="sm" variant="outline">
                  <Link to={`/admin/storage/${id}/explorer`}>
                    <FolderOpen aria-hidden="true" />
                    {t("storage.browse")}
                  </Link>
                </Button>
              }
            >
              <fieldset disabled={busy} className="grid min-w-0 gap-4">
                <FormField id="storage-name" label={t("storage.name")}>
                  <Input id="storage-name" required maxLength={100} {...form.register("name")} />
                </FormField>
                <div className="space-y-2">
                  <label className="flex w-fit items-center gap-2 text-sm font-medium">
                    <ControlledCheckbox control={form.control} name="enabled" />
                    {t("status.ENABLED")}
                  </label>
                  <p className="text-sm leading-6 text-muted-foreground">
                    {t("adminUi.storageEnabledHelp", {
                      defaultValue:
                        "Only enabled storage locations are available when choosing files to import.",
                    })}
                  </p>
                </div>
              </fieldset>
            </AdminSection>
            <div className="flex flex-wrap gap-2 border-t border-border pt-5">
              <Button type="submit" disabled={busy}>
                {update.isPending ? (
                  <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />
                ) : null}
                {update.isPending
                  ? t("adminUi.storageSaving", { defaultValue: "Saving…" })
                  : t("common.save")}
              </Button>
              <Button asChild variant="outline">
                <Link to="/admin/storage">{t("common.cancel")}</Link>
              </Button>
            </div>
          </form>
          <AdminSection
            title={t("adminUi.storageRemoveTitle", { defaultValue: "Remove storage" })}
            description={t("storageDelete.confirm")}
          >
            <ConfirmAction
              title={t("users.delete")}
              description={t("storageDelete.confirm")}
              destructive
              onConfirm={() =>
                remove.mutate(id, { onSuccess: () => void navigate("/admin/storage") })
              }
            >
              <Button type="button" variant="outline" disabled={busy}>
                {remove.isPending ? (
                  <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />
                ) : null}
                {remove.isPending
                  ? t("adminUi.storageDeleting", { defaultValue: "Deleting…" })
                  : t("users.delete")}
              </Button>
            </ConfirmAction>
          </AdminSection>
        </div>
      ) : null}
    </div>
  );
}
