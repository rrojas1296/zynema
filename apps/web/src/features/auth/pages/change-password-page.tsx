import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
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

export function ChangePasswordPage({ withinAccount = false }: { withinAccount?: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const change = useChangePassword();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: "", password: "", confirmation: "" },
  });
  const errors = form.formState.errors;
  const Heading = withinAccount ? "h2" : "h1";

  return (
    <section
      aria-labelledby="change-password-title"
      className={withinAccount ? "max-w-lg" : undefined}
    >
      {withinAccount ? (
        <Button asChild variant="link" className="mb-4 px-0">
          <Link to="/account/security">{t("common.back")}</Link>
        </Button>
      ) : null}
      <Heading
        id="change-password-title"
        className={
          withinAccount
            ? "text-xl font-semibold tracking-tight"
            : "text-2xl font-semibold tracking-tight"
        }
      >
        {t("auth.change")}
      </Heading>
      <p className="mt-2 text-sm text-muted-foreground">{t("auth.policy")}</p>
      <form
        className="mt-6 grid gap-4"
        onSubmit={form.handleSubmit(async (values) => {
          const result = await change.mutateAsync(values).catch(() => null);
          if (!result) return;
          useAuthStore.getState().updateAccount(result.data);
          form.reset();
          if (!withinAccount) await navigate(accountLanding(result.data), { replace: true });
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
        {withinAccount && change.isSuccess && !form.formState.isDirty ? (
          <p role="status" className="text-sm">
            {t("accountUi.saved")}
          </p>
        ) : null}
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {t("common.save")}
        </Button>
      </form>
    </section>
  );
}
