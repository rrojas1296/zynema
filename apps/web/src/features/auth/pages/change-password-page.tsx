import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { z } from "zod";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/features/auth/components/password-input";
import { useChangePassword } from "@/features/auth/hooks/use-change-password";
import { accountLanding } from "@/features/auth/utils/account-landing";
import { useAuthStore } from "@/stores/auth-store";

const schema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    password: z.string().min(12).max(128),
    confirmation: z.string().min(12).max(128),
  })
  .refine((value) => value.password === value.confirmation, {
    path: ["confirmation"],
    message: "PASSWORD_MISMATCH",
  });
const fields = [
  ["currentPassword", "current"],
  ["password", "new"],
  ["confirmation", "confirm"],
] as const;

export function ChangePasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const change = useChangePassword();
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  const errors = form.formState.errors;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{t("auth.change")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("auth.policy")}</p>
      <form
        className="mt-6 grid gap-4"
        onSubmit={form.handleSubmit(async (values) => {
          const result = await change.mutateAsync(values).catch(() => null);
          if (!result) return;
          useAuthStore.getState().updateAccount(result.data);
          await navigate(accountLanding(result.data), { replace: true });
        })}
      >
        {fields.map(([name, label]) => (
          <FormField
            key={name}
            id={name}
            label={t(`auth.${label}`)}
            error={
              errors[name]
                ? t(
                    errors[name]?.message === "PASSWORD_MISMATCH"
                      ? "errors.PASSWORD_MISMATCH"
                      : "errors.VALIDATION_FAILED",
                  )
                : undefined
            }
          >
            <PasswordInput
              id={name}
              autoComplete={name === "currentPassword" ? "current-password" : "new-password"}
              minLength={name === "currentPassword" ? 1 : 12}
              maxLength={128}
              required
              {...form.register(name)}
            />
          </FormField>
        ))}
        <Feedback error={change.error} />
        <Button type="submit" disabled={change.isPending}>
          {t("common.save")}
        </Button>
      </form>
    </>
  );
}
