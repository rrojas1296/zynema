import { useEffect, useRef, useState, type ReactNode } from "react";
import { ProfileAvatar } from "@/features/profiles/components/profile-avatar";
import { Upload } from "lucide-react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type ProfilePhotoError = "type" | "size";

interface Props {
  children: ReactNode;
  profileId: string;
  name: string;
  avatar: string;
  avatarGradient?: readonly string[];
  file: File | null;
  fileError?: ProfilePhotoError;
  urlError?: string;
  disabled: boolean;
  registration: UseFormRegisterReturn<"avatar">;
  onFileChange: (file: File | null, error?: ProfilePhotoError) => void;
  onClear: () => void;
}

export function ProfileAvatarField({
  children,
  profileId,
  name,
  avatar,
  avatarGradient,
  file,
  fileError,
  urlError,
  disabled,
  registration,
  onFileChange,
  onClear,
}: Props) {
  const { t } = useTranslation();
  const [preview, setPreview] = useState("");
  const input = useRef<HTMLInputElement>(null);

  // Object URLs are external resources: allocate and revoke within the same effect.
  /* oxlint-disable react/set-state-in-effect */
  useEffect(() => {
    if (!file) {
      setPreview("");
      if (input.current) input.current.value = "";
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  /* oxlint-enable react/set-state-in-effect */

  const validationError =
    fileError === "type"
      ? t("profilePhoto.invalidType", { defaultValue: "Choose a JPEG, PNG, or WebP image." })
      : fileError === "size"
        ? t("profilePhoto.tooLarge", { defaultValue: "Choose an image no larger than 5 MiB." })
        : undefined;
  const image = file ? preview : avatar.startsWith("https://") ? avatar : "";

  return (
    <div className="grid items-start gap-6 sm:grid-cols-[128px_minmax(0,1fr)] sm:gap-8">
      <div className="flex flex-col items-center gap-3">
        <ProfileAvatar
          profileId={profileId}
          name={name}
          avatar={image}
          avatarGradient={avatarGradient}
          label={t("profilePhoto.preview", { defaultValue: "Profile photo preview" })}
          className="size-28 text-4xl sm:size-32 sm:text-5xl"
        />
        {!image ? (
          <p className="max-w-52 text-center text-xs leading-5 text-muted-foreground">
            {t("profilePhoto.defaultHint")}
          </p>
        ) : null}
      </div>
      <div className="min-w-0 space-y-6">
        {children}
        <div className="space-y-3">
          <p className="text-sm font-medium" id="profile-photo-label">
            {t("profilePhoto.optionalLabel")}
          </p>
          <Tabs defaultValue="upload" onValueChange={() => onFileChange(null)}>
            <TabsList aria-labelledby="profile-photo-label">
              <TabsTrigger value="upload" type="button" disabled={disabled}>
                {t("profilePhoto.uploadTab", { defaultValue: "Upload" })}
              </TabsTrigger>
              <TabsTrigger value="url" type="button" disabled={disabled}>
                {t("profilePhoto.urlTab", { defaultValue: "URL" })}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="upload" className="mt-4 space-y-2">
              {urlError ? (
                <p role="alert" className="text-sm text-destructive">
                  {urlError}
                </p>
              ) : null}
              <div className="space-y-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  disabled={disabled}
                  onClick={() => input.current?.click()}
                  aria-describedby={`profile-photo-help${fileError ? " profile-photo-file-error" : ""}`}
                >
                  <Upload aria-hidden="true" />
                  {t("profilePhoto.chooseFile", { defaultValue: "Choose a photo" })}
                </Button>
                <Input
                  ref={input}
                  id="profile-photo-file"
                  type="file"
                  className="hidden"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  disabled={disabled}
                  aria-invalid={Boolean(fileError)}
                  aria-describedby={`profile-photo-help${fileError ? " profile-photo-file-error" : ""}`}
                  onChange={(event) => {
                    const selected = event.target.files?.[0] ?? null;
                    const error = selected
                      ? !["image/jpeg", "image/png", "image/webp"].includes(selected.type)
                        ? "type"
                        : selected.size > 5 * 1024 * 1024
                          ? "size"
                          : undefined
                      : undefined;
                    onFileChange(error ? null : selected, error);
                    if (error) event.target.value = "";
                  }}
                />
                {file ? (
                  <p className="truncate text-sm" title={file.name}>
                    {file.name}
                  </p>
                ) : null}
                {validationError ? (
                  <p
                    id="profile-photo-file-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {validationError}
                  </p>
                ) : null}
              </div>
              <p id="profile-photo-help" className="text-xs leading-5 text-muted-foreground">
                {t("profilePhoto.uploadHelp", {
                  defaultValue:
                    "JPEG, PNG, or WebP, up to 5 MiB. Your photo uploads when you save.",
                })}
              </p>
            </TabsContent>
            <TabsContent value="url" className="mt-4 space-y-2">
              <FormField
                id="avatar"
                label={t("profilePhoto.urlLabel", { defaultValue: "Photo URL" })}
                error={urlError}
              >
                <Input
                  id="avatar"
                  type="url"
                  disabled={disabled}
                  aria-invalid={Boolean(urlError)}
                  aria-describedby={`avatar-help${urlError ? " avatar-error" : ""}`}
                  {...registration}
                />
              </FormField>
              <p id="avatar-help" className="text-sm leading-6 text-muted-foreground">
                {t("profilePhoto.urlHelp", {
                  defaultValue: "Use an HTTPS image URL, or leave the photo empty.",
                })}
              </p>
            </TabsContent>
          </Tabs>
          {file || avatar || fileError ? (
            <Button
              type="button"
              variant="outline"
              className="justify-self-start"
              disabled={disabled}
              onClick={onClear}
            >
              {t("profilePhoto.remove", { defaultValue: "Remove photo" })}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
