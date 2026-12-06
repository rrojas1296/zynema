import { useEffect, useRef, useState } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type ProfilePhotoError = "type" | "size";

interface Props {
  avatar: string;
  file: File | null;
  fileError?: ProfilePhotoError;
  urlError?: string;
  disabled: boolean;
  registration: UseFormRegisterReturn<"avatar">;
  onFileChange: (file: File | null, error?: ProfilePhotoError) => void;
  onClear: () => void;
}

export function ProfileAvatarField({
  avatar,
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
    <div className="grid gap-4">
      <p className="text-sm font-medium" id="profile-photo-label">
        {t("profilePhoto.label", { defaultValue: "Profile photo" })}
      </p>
      {image ? (
        <img
          src={image}
          alt={t("profilePhoto.preview", { defaultValue: "Profile photo preview" })}
          className="size-24 rounded-full object-cover"
          referrerPolicy="no-referrer"
        />
      ) : null}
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
          <FormField
            id="profile-photo-file"
            label={t("profilePhoto.chooseFile", { defaultValue: "Choose a photo" })}
            error={validationError}
          >
            <Input
              ref={input}
              id="profile-photo-file"
              type="file"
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
          </FormField>
          <p id="profile-photo-help" className="text-sm leading-6 text-muted-foreground">
            {t("profilePhoto.uploadHelp", {
              defaultValue: "JPEG, PNG, or WebP, up to 5 MiB. Your photo uploads when you save.",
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
  );
}
