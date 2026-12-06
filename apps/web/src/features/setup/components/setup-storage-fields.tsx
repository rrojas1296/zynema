import { useState } from "react";
import { CheckCircle2, FolderOpen, LoaderCircle, PlugZap } from "lucide-react";
import { useFormContext, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectItem } from "@/components/ui/select";
import { ControlledSelect } from "@/components/shared/controlled-select";
import { useDebounce } from "@/hooks/use-debounce";
import { v4 } from "@/lib/installation-id";
import {
  useCreateSetupDirectory,
  useListSetupStorage,
  useTestSetupStorage,
} from "@/features/setup/hooks/use-setup-storage";
import type { SetupStorageSource } from "@/features/setup/hooks/use-setup-storage";
import { buildCredentials } from "@/features/setup/schemas/setup-form";
import type { SetupForm } from "@/features/setup/schemas/setup-form";
import { testSetupStorageService } from "@/features/setup/services/setup-services";
import { StorageExplorer } from "@/features/storage/components/storage-explorer";
import type { BrowseStorageRequest } from "@/features/storage/types/storage.types";

const remoteFields = [
  ["bucket", "bucket"],
  ["region", "region"],
  ["accessKey", "key"],
  ["secretKey", "secret"],
  ["prefix", "prefix"],
] as const;

export function SetupStorageFields() {
  const { t } = useTranslation();
  const { register, getValues, setValue, control } = useFormContext<SetupForm>();
  const type = useWatch({ control, name: "type" });
  const [source, setSource] = useState<SetupStorageSource | null>(null);
  const [request, update] = useState<BrowseStorageRequest>({ path: "", q: "" });
  const [formError, setError] = useState<unknown>(null);
  const q = useDebounce(request.q);
  const test = useTestSetupStorage();
  const list = useListSetupStorage(source, { ...request, q });
  const mkdir = useCreateSetupDirectory(source);

  function validate(mode: "test" | "browse") {
    setError(null);
    try {
      const credentials = buildCredentials(getValues());
      const token = getValues("token");
      if (mode === "test") test.mutate(() => testSetupStorageService(credentials, token));
      else {
        update({ path: "", q: "" });
        setSource({ id: v4(), credentials, token });
      }
    } catch (error) {
      setError(error);
    }
  }

  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="storageName" label={t("storage.name")}>
          <Input id="storageName" required maxLength={100} {...register("storageName")} />
        </FormField>
        <FormField id="storage-type" label={t("storage.type")}>
          <ControlledSelect
            id="storage-type"
            control={control}
            name="type"
            onValueChange={() => {
              setSource(null);
              test.reset();
            }}
          >
            <SelectItem value="LOCAL">{t("storage.local")}</SelectItem>
            <SelectItem value="AMAZON_S3">{t("storage.s3")}</SelectItem>
            <SelectItem value="BACKBLAZE_B2">{t("storage.b2")}</SelectItem>
          </ControlledSelect>
        </FormField>
      </div>
      {type === "LOCAL" ? (
        <FormField id="root" label={t("storage.root")}>
          <Input id="root" required {...register("root")} />
        </FormField>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {remoteFields.map(([name, label]) => (
            <FormField key={name} id={name} label={t(`storage.${label}`)}>
              <Input
                id={name}
                type={name === "secretKey" ? "password" : "text"}
                required={name !== "prefix"}
                autoComplete="off"
                {...register(name)}
              />
            </FormField>
          ))}
        </div>
      )}
      {type === "BACKBLAZE_B2" ? (
        <FormField id="endpoint" label={t("storage.endpoint")}>
          <Input id="endpoint" type="url" required {...register("endpoint")} />
        </FormField>
      ) : null}
      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-5">
        <Button
          type="button"
          variant="outline"
          disabled={test.isPending}
          onClick={() => validate("test")}
        >
          {test.isPending ? (
            <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <PlugZap aria-hidden="true" />
          )}
          {t(test.isPending ? "common.loading" : "storage.test")}
        </Button>
        <Button type="button" variant="outline" onClick={() => validate("browse")}>
          <FolderOpen aria-hidden="true" />
          {t("storage.browse")}
        </Button>
      </div>
      <Feedback error={formError ?? test.error} />
      {test.isSuccess ? (
        <p role="status" className="flex items-center gap-2 text-sm text-success">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          {t("storage.works")}
        </p>
      ) : null}
      {source ? (
        <StorageExplorer
          request={request}
          update={update}
          page={list.data?.data}
          loading={list.isFetching}
          error={list.error ?? mkdir.error}
          refresh={() => void list.refetch()}
          mkdir={(name) => mkdir.mutate({ name, path: request.path })}
          onSelect={(path) => {
            const credentials = source.credentials;
            if (credentials.type === "LOCAL")
              setValue(
                "root",
                [credentials.root.replace(/\/$/, ""), path].filter(Boolean).join("/") || "/",
              );
            else setValue("prefix", [credentials.prefix, path].filter(Boolean).join("/"));
            setSource(null);
            test.reset();
          }}
        />
      ) : null}
    </>
  );
}
