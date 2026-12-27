import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, LoaderCircle, Server } from "lucide-react";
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
import { selectServerAddress, useConnectionStore } from "@/stores/connection-store";
import { useBillingSettings } from "@/features/billing/hooks/use-billing";

const schema = z.object({ email: z.email().max(254), password: z.string().min(1).max(128) });

export function LoginPage() {
  const { t } = useTranslation();
  const discover = useDiscoverServer();
  const login = useLoginUser();
  const billing = useBillingSettings();
  const navigate = useNavigate();
  const account = useAuthStore((state) => state.session?.account);
  const serverUrl = useConnectionStore(selectServerAddress);
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });
  if (account) return <Navigate to={accountLanding(account)} replace />;

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{t("auth.title")}</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("authFlow.loginHelp")}</p>
      <div className="mt-6 flex min-w-0 items-center gap-3 rounded-lg border border-border p-3">
        <Server className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm font-medium">
            {discover.data ? (
              <span className="size-1.5 shrink-0 rounded-full bg-success" aria-hidden="true" />
            ) : null}
            <span className="truncate">{discover.data?.name ?? t("authFlow.serverStep")}</span>
          </p>
          {serverUrl ? (
            <p className="mt-0.5 break-all text-xs leading-5 text-muted-foreground">{serverUrl}</p>
          ) : null}
        </div>
        <Button asChild variant="ghost" size="sm" className="shrink-0">
          <Link to="/connect" aria-label={t("connect.switch")}>
            {t("authFlow.changeServer")}
          </Link>
        </Button>
      </div>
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
            className="h-11"
            placeholder={t("authFlow.emailPlaceholder")}
            disabled={login.isPending}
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
            className="h-11"
            disabled={login.isPending}
            aria-invalid={!!form.formState.errors.password}
            aria-describedby={form.formState.errors.password ? "login-password-error" : undefined}
            autoComplete="current-password"
            required
            {...form.register("password")}
          />
        </FormField>
        <Feedback error={login.error ?? discover.error} />
        <Button
          type="submit"
          className="mt-1 h-11 w-full"
          disabled={login.isPending || discover.isError}
        >
          {login.isPending ? (
            <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" />
          ) : null}
          {t(login.isPending ? "auth.busy" : "auth.submit")}
          {!login.isPending ? <ArrowRight aria-hidden="true" /> : null}
        </Button>
      </form>
      {billing.data?.enabled && billing.data.registrationEnabled ? (
        <Button asChild variant="link" className="mt-4 w-full">
          <Link to="/register">{t("billing.register")}</Link>
        </Button>
      ) : null}
    </>
  );
}
