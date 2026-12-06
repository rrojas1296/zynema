import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { FormField } from "@/components/shared/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PasswordInput } from "@/features/auth/components/password-input";
import type { SetupForm } from "@/features/setup/schemas/setup-form";

export function SetupServerFields() {
  const { t } = useTranslation();
  const { register } = useFormContext<SetupForm>();
  return (
    <>
      <FormField id="serverName" label={t("setup.name")}>
        <Input
          id="serverName"
          maxLength={100}
          required
          autoComplete="off"
          {...register("serverName")}
        />
      </FormField>
      <FormField id="description" label={t("setup.description")}>
        <Textarea id="description" rows={3} maxLength={500} {...register("description")} />
      </FormField>
      <FormField id="logo" label={t("setup.logo")}>
        <Input id="logo" type="url" maxLength={2048} {...register("logo")} />
      </FormField>
      <div className="border-t border-border pt-5">
        <FormField id="token" label={t("setup.token")}>
          <PasswordInput
            id="token"
            minLength={32}
            maxLength={256}
            required
            autoComplete="off"
            aria-describedby="token-hint"
            {...register("token")}
          />
          <p id="token-hint" className="text-xs text-muted-foreground">
            {t("setup.tokenHint")}
          </p>
        </FormField>
      </div>
    </>
  );
}
