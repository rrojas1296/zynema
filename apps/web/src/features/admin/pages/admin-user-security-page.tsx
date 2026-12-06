import { useForm } from "react-hook-form";
import { LoaderCircle } from "lucide-react";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { PasswordInput } from "@/features/auth/components/password-input";
import { useResetUserPassword } from "@/features/admin/hooks/use-admin-data";

export function AdminUserSecurityPage() {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const reset = useResetUserPassword();
  const form = useForm<{ password: string; confirmation: string }>();
  return (
    <section className="min-w-0 max-w-3xl space-y-8">
      <Button asChild variant="link" className="px-0">
        <Link to={`/admin/users/${id}/edit`}>{t("common.back")}</Link>
      </Button>
      <AdminPageHeader
        title={t("users.reset")}
        description={t("adminUi.userResetDescription", {
          defaultValue:
            "Set a new password for this account. Share it only through a secure channel.",
        })}
      />
      <AdminSection
        title={t("account.security")}
        description={t("adminUi.userPasswordRequirements", {
          defaultValue: "Use 12–128 characters and enter the same password in both fields.",
        })}
      >
        <Feedback
          error={
            reset.error ?? (form.formState.errors.root ? new Error("PASSWORD_MISMATCH") : null)
          }
        />
        {reset.isSuccess ? (
          <p role="status" className="text-sm text-success">
            {t("account.saved")}
          </p>
        ) : null}
        <form
          className="grid max-w-lg gap-4"
          onSubmit={form.handleSubmit((values) => {
            if (values.password !== values.confirmation) {
              form.setError("root", { message: "PASSWORD_MISMATCH" });
              return;
            }
            reset.mutate({ id, ...values }, { onSuccess: () => form.reset() });
          })}
        >
          <FormField id="reset-pass" label={t("auth.new")}>
            <PasswordInput
              id="reset-pass"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
              {...form.register("password")}
            />
          </FormField>
          <FormField id="reset-confirm" label={t("auth.confirm")}>
            <PasswordInput
              id="reset-confirm"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
              {...form.register("confirmation")}
            />
          </FormField>
          <Button type="submit" disabled={reset.isPending}>
            {reset.isPending ? (
              <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
            ) : null}
            {reset.isPending ? t("common.loading") : t("users.reset")}
          </Button>
        </form>
      </AdminSection>
    </section>
  );
}
