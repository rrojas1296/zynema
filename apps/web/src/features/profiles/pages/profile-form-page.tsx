import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState } from "react";
import {
  ProfileAvatarField,
  type ProfilePhotoError,
} from "@/features/profiles/components/profile-avatar-field";
import { uploadProfileAvatarService } from "@/features/profiles/services/upload-profile-avatar.service";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { Link, useNavigate, useParams } from "react-router";
import { z } from "zod";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useCreateProfile,
  useDeleteProfile,
  useEditProfile,
  useFetchProfiles,
} from "@/features/profiles/hooks/use-profiles";
import { useAuthStore } from "@/stores/auth-store";

const schema = z.object({
  name: z.string().trim().min(1).max(50),
  avatar: z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(2048)]),
});

export function ProfileFormPage({ withinAccount = false }: { withinAccount?: boolean }) {
  const { t } = useTranslation();
  const { id, userId } = useParams();
  const base = userId
    ? `/admin/users/${userId}/profiles`
    : withinAccount
      ? "/account/profiles"
      : "/profiles";
  const navigate = useNavigate();
  const query = useFetchProfiles(userId);
  const current = query.data?.data.find((profile) => profile.id === id);
  const create = useCreateProfile(userId);
  const edit = useEditProfile(userId);
  const remove = useDeleteProfile(userId);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<ProfilePhotoError>();
  const [uploadError, setUploadError] = useState<unknown>();
  const [uploading, setUploading] = useState(false);
  const submission = useRef<AbortController | null>(null);
  const submitting = useRef(false);
  useEffect(() => () => submission.current?.abort(), []);
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    values: { name: current?.name ?? "", avatar: current?.avatar ?? "" },
    resetOptions: { keepDirtyValues: true },
  });
  // RHF requires a dirtyFields subscription for keepDirtyValues during query refetches.
  const { dirtyFields, isSubmitting } = form.formState;
  void dirtyFields;
  const avatar = useWatch({ control: form.control, name: "avatar" });
  const name = useWatch({ control: form.control, name: "name" });
  const busy = isSubmitting || uploading || remove.isPending;
  const embedded = Boolean(userId) || withinAccount;
  const Container = embedded ? "section" : "main";
  return (
    <Container
      className={
        embedded
          ? "min-w-0 max-w-3xl space-y-8"
          : "mx-auto min-w-0 max-w-3xl space-y-8 px-5 py-8 sm:px-8 sm:py-12"
      }
    >
      <Button asChild variant="link" className="px-0">
        <Link to={base}>
          <ArrowLeft aria-hidden="true" />
          {t("nav.profiles")}
        </Link>
      </Button>
      {withinAccount ? (
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            {t(id ? "profiles.edit" : "profiles.create")}
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {t(id ? "adminUi.userProfileFormDescription" : "profiles.createDescription")}
          </p>
        </div>
      ) : (
        <AdminPageHeader
          title={t(id ? "profiles.edit" : "profiles.create")}
          description={t(id ? "adminUi.userProfileFormDescription" : "profiles.createDescription")}
        />
      )}
      {id || query.isError ? <AdminQueryState query={query} /> : null}
      <Feedback error={uploadError ?? create.error ?? edit.error ?? remove.error} />
      {uploadError ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("profilePhoto.uploadFailed", {
            defaultValue: "Photo upload failed. Save again to retry, or choose another photo.",
          })}
        </p>
      ) : null}
      {id && !current && !query.isPending && !query.isError ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("errors.PROFILE_NOT_FOUND")}
        </p>
      ) : null}
      {id && (query.isPending || query.isError || !current) ? null : (
        <form
          className="space-y-8"
          onSubmit={(event) =>
            form.handleSubmit(async ({ name, avatar }) => {
              if (submitting.current || fileError || remove.isPending) return;
              submitting.current = true;
              const controller = new AbortController();
              submission.current = controller;
              setUploadError(undefined);
              try {
                if (file) {
                  setUploading(true);
                  try {
                    const response = await uploadProfileAvatarService(file, controller.signal);
                    if (controller.signal.aborted) return;
                    avatar = response.data.url;
                    // Keep the completed upload if saving fails; retry only the profile mutation.
                    form.setValue("avatar", avatar, { shouldDirty: true, shouldValidate: true });
                    setFile(null);
                  } catch (error) {
                    if (!controller.signal.aborted) setUploadError(error);
                    return;
                  } finally {
                    if (!controller.signal.aborted) setUploading(false);
                  }
                }
                if (controller.signal.aborted) return;
                const input = { name, avatar: avatar || null };
                const result = await (
                  id ? edit.mutateAsync({ id, input }) : create.mutateAsync(input)
                ).catch(() => null);
                if (result && !controller.signal.aborted) await navigate(base, { replace: true });
              } finally {
                submitting.current = false;
              }
            })(event)
          }
        >
          <fieldset disabled={busy} className="min-w-0 space-y-8" aria-busy={busy}>
            <ProfileAvatarField
              profileId={id ?? "new-profile"}
              name={name}
              avatar={avatar}
              avatarGradient={current?.avatarGradient}
              file={file}
              fileError={fileError}
              urlError={form.formState.errors.avatar ? t("errors.INVALID_URL") : undefined}
              disabled={busy}
              registration={form.register("avatar")}
              onFileChange={(selected, error) => {
                setFile(selected);
                setFileError(error);
                setUploadError(undefined);
                if (selected)
                  form.setValue("avatar", "", { shouldDirty: true, shouldValidate: true });
              }}
              onClear={() => {
                setFile(null);
                setFileError(undefined);
                setUploadError(undefined);
                form.setValue("avatar", "", { shouldDirty: true, shouldValidate: true });
              }}
            >
              <FormField
                id="profile-name"
                label={t("common.name")}
                error={form.formState.errors.name ? t("errors.VALIDATION_FAILED") : undefined}
              >
                <Input
                  id="profile-name"
                  required
                  maxLength={50}
                  autoComplete="off"
                  placeholder={t("profiles.namePlaceholder")}
                  className="h-11"
                  {...form.register("name")}
                />
              </FormField>
            </ProfileAvatarField>
            <div className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:justify-end">
              <Button type="submit" disabled={busy || Boolean(fileError)}>
                {form.formState.isSubmitting ? (
                  <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
                ) : null}
                {uploading
                  ? t("profilePhoto.uploading", { defaultValue: "Uploading photo…" })
                  : isSubmitting
                    ? t("common.loading")
                    : t(id ? "common.save" : "profiles.create")}
              </Button>
              <Button asChild variant="ghost" className="sm:order-first">
                <Link to={base}>{t("common.cancel")}</Link>
              </Button>
            </div>
            {id ? (
              <AdminSection title={t("profiles.delete")} description={t("profiles.confirmDelete")}>
                <ConfirmAction
                  title={t("profiles.delete")}
                  description={t("profiles.confirmDelete")}
                  destructive
                  onConfirm={() =>
                    remove.mutate(id, {
                      onSuccess: () => {
                        if (!userId && useAuthStore.getState().profileId === id)
                          useAuthStore.getState().selectProfile(null);
                        void navigate(base, { replace: true });
                      },
                    })
                  }
                >
                  <Button type="button" variant="outline" disabled={remove.isPending}>
                    {remove.isPending ? (
                      <LoaderCircle
                        className="size-4 motion-safe:animate-spin"
                        aria-hidden="true"
                      />
                    ) : null}
                    {remove.isPending ? t("common.loading") : t("profiles.delete")}
                  </Button>
                </ConfirmAction>
              </AdminSection>
            ) : null}
          </fieldset>
        </form>
      )}
    </Container>
  );
}
