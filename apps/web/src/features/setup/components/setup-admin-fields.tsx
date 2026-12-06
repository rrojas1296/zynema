import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { FormField } from "@/components/shared/form-field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/features/auth/components/password-input";
import type { SetupForm } from "@/features/setup/schemas/setup-form";

export function SetupAdminFields() {
  const { t } = useTranslation();
  const { register } = useFormContext<SetupForm>();
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <FormField id="adminName" label={t("setup.adminName")}>
        <Input
          id="adminName"
          maxLength={100}
          required
          autoComplete="name"
          {...register("adminName")}
        />
      </FormField>
      <FormField id="email" label={t("auth.email")}>
        <Input
          id="email"
          type="email"
          maxLength={254}
          required
          autoComplete="email"
          {...register("email")}
        />
      </FormField>
      <FormField id="password" label={t("auth.password")}>
        <PasswordInput
          id="password"
          required
          minLength={12}
          maxLength={128}
          autoComplete="new-password"
          aria-describedby="setup-password-policy"
          {...register("password")}
        />
        <p id="setup-password-policy" className="text-xs leading-5 text-muted-foreground">
          {t("auth.policy")}
        </p>
      </FormField>
      <FormField id="confirmation" label={t("auth.confirm")}>
        <PasswordInput
          id="confirmation"
          required
          minLength={12}
          maxLength={128}
          autoComplete="new-password"
          {...register("confirmation")}
        />
      </FormField>
    </div>
  );
}
