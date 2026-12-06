import { useState } from "react";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectItem } from "@/components/ui/select";
import { ControlledSelect } from "@/components/shared/controlled-select";
import {
  buildCredentials,
  setupDefaults,
  storageFields,
} from "@/features/setup/schemas/setup-form";
import { useCreateStorage } from "@/features/storage/hooks/use-storage";

const remote = [
  ["bucket", "bucket"],
  ["region", "region"],
  ["accessKey", "key"],
  ["secretKey", "secret"],
  ["prefix", "prefix"],
] as const;

export function StorageFormPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const create = useCreateStorage();
  const [failure, setFailure] = useState<unknown>(null);
  const form = useForm<z.infer<typeof storageFields>>({
    resolver: zodResolver(storageFields),
    defaultValues: storageFields.safeParse(setupDefaults).data,
  });
  const type = useWatch({ control: form.control, name: "type" });
  return (
    <div className="space-y-8">
      <AdminPageHeader
        title={t("storage.add")}
        description={t("adminUi.storageCreateDescription", {
          defaultValue: "Connect a local directory or cloud bucket, then browse its files.",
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
      <Feedback error={failure ?? create.error} />
      <form
        className="max-w-2xl space-y-6"
        aria-busy={create.isPending}
        onSubmit={form.handleSubmit(async (values) => {
          setFailure(null);
          try {
            const { data } = await create.mutateAsync({
              name: values.storageName,
              credentials: buildCredentials(values),
            });
            await navigate(`/admin/storage/${data.id}/explorer`);
          } catch (error) {
            setFailure(error);
          }
        })}
      >
        <AdminSection
          title={t("adminUi.storageConnection", { defaultValue: "Storage connection" })}
          description={t("adminUi.storageConnectionDescription", {
            defaultValue:
              "Choose a storage type and enter the connection details for this location.",
          })}
        >
          <fieldset disabled={create.isPending} className="grid min-w-0 gap-4">
            <FormField
              id="store-name"
              label={t("storage.name")}
              error={form.formState.errors.storageName?.message}
            >
              <Input id="store-name" required {...form.register("storageName")} />
            </FormField>
            <FormField
              id="store-type"
              label={t("storage.type")}
              error={form.formState.errors.type?.message}
            >
              <ControlledSelect id="store-type" control={form.control} name="type">
                <SelectItem value="LOCAL">{t("storage.local")}</SelectItem>
                <SelectItem value="AMAZON_S3">{t("storage.s3")}</SelectItem>
                <SelectItem value="BACKBLAZE_B2">{t("storage.b2")}</SelectItem>
              </ControlledSelect>
            </FormField>
            {type === "LOCAL" ? (
              <FormField
                id="store-root"
                label={t("storage.root")}
                error={form.formState.errors.root?.message}
              >
                <Input id="store-root" required {...form.register("root")} />
              </FormField>
            ) : (
              remote.map(([name, label]) => (
                <FormField
                  key={name}
                  id={name}
                  label={t(`storage.${label}`)}
                  error={form.formState.errors[name]?.message}
                >
                  <Input
                    id={name}
                    required={name !== "prefix"}
                    autoComplete="off"
                    type={name === "secretKey" ? "password" : "text"}
                    {...form.register(name)}
                  />
                </FormField>
              ))
            )}
            {type === "BACKBLAZE_B2" ? (
              <FormField
                id="store-endpoint"
                label={t("storage.endpoint")}
                error={form.formState.errors.endpoint?.message}
              >
                <Input id="store-endpoint" type="url" required {...form.register("endpoint")} />
              </FormField>
            ) : null}
          </fieldset>
        </AdminSection>
        <div className="flex flex-wrap gap-2 border-t border-border pt-5">
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? (
              <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />
            ) : null}
            {create.isPending
              ? t("adminUi.storageSaving", { defaultValue: "Saving…" })
              : t("common.save")}
          </Button>
          <Button asChild variant="outline">
            <Link to="/admin/storage">{t("common.cancel")}</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
