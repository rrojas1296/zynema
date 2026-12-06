import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useNavigate } from "react-router";
import { z } from "zod";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/features/auth/components/password-input";
import { useLoginUser } from "@/features/auth/hooks/use-login-user";
import { accountLanding } from "@/features/auth/utils/account-landing";
import { getDevice } from "@/features/auth/utils/device";
import { useDiscoverServer } from "@/features/connection/hooks/use-discover-server";
import { useAuthStore } from "@/stores/auth-store";

const schema = z.object({ email: z.email().max(254), password: z.string().min(1).max(128) });

export function LoginPage() {
  const { t } = useTranslation();
  const discover = useDiscoverServer();
  const login = useLoginUser();
  const navigate = useNavigate();
  const account = useAuthStore((state) => state.session?.account);
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });
  if (account) return <Navigate to={accountLanding(account)} replace />;

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{t("auth.title")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("auth.description")}</p>
      {discover.data ? (
        <p className="mt-5 inline-flex max-w-full items-center gap-2 text-xs text-muted-foreground">
          <span className="size-2 shrink-0 rounded-full bg-success" aria-hidden="true" />
          <span className="truncate">{t("auth.connected", { name: discover.data.name })}</span>
        </p>
      ) : null}
      <form
        className="mt-7 grid gap-5"
        aria-busy={login.isPending}
        onSubmit={form.handleSubmit(async (values) => {
          const session = await login
            .mutateAsync({ ...values, device: getDevice() })
            .catch(() => null);
          if (!session) return;
          useAuthStore.getState().authenticate(session.data);
          await navigate(accountLanding(session.data.account), { replace: true });
        })}
      >
        <FormField
          id="login-email"
          label={t("auth.email")}
          error={form.formState.errors.email ? t("errors.VALIDATION_FAILED") : undefined}
        >
          <Input
            id="login-email"
            type="email"
            inputMode="email"
            spellCheck={false}
            autoCapitalize="none"
            aria-invalid={!!form.formState.errors.email}
            aria-describedby={form.formState.errors.email ? "login-email-error" : undefined}
            autoComplete="username"
            required
            {...form.register("email")}
          />
        </FormField>
        <FormField
          id="login-password"
          label={t("auth.password")}
          error={form.formState.errors.password ? t("errors.VALIDATION_FAILED") : undefined}
        >
          <PasswordInput
            id="login-password"
            aria-invalid={!!form.formState.errors.password}
            aria-describedby={form.formState.errors.password ? "login-password-error" : undefined}
            autoComplete="current-password"
            required
            {...form.register("password")}
          />
        </FormField>
        <Feedback error={login.error ?? discover.error} />
        <Button type="submit" disabled={login.isPending || discover.isError}>
          {t(login.isPending ? "auth.busy" : "auth.submit")}
        </Button>
      </form>
      <Button asChild variant="link" className="mt-5 text-muted-foreground">
        <Link to="/connect">{t("connect.switch")}</Link>
      </Button>
    </>
  );
}
