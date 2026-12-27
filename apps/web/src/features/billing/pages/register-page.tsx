import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link, Navigate, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { api } from "@/lib/axios";
import { useAuthStore } from "@/stores/auth-store";
import { useConnectionStore } from "@/stores/connection-store";
import { usesWebSession, withWebSessionLock } from "@/features/auth/utils/web-session";
import { getDevice } from "@/features/auth/utils/device";
import { accountLanding } from "@/features/auth/utils/account-landing";
import { PasswordInput } from "@/features/auth/components/password-input";
import type { Session } from "@/features/auth/types/auth.types";
import type { HttpResponse } from "@/types/http.types";
import { FormField } from "@/components/shared/form-field";
import { Feedback } from "@/components/shared/feedback";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useBillingSettings } from "../hooks/use-billing";

interface RegisterInput {
  planId: string;
  name: string;
  email: string;
  password: string;
  confirmation: string;
}
export function RegisterPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const settings = useBillingSettings();
  const account = useAuthStore((state) => state.session?.account);
  const [input, setInput] = useState<RegisterInput>({
    planId: "",
    name: "",
    email: "",
    password: "",
    confirmation: "",
  });
  const [mismatch, setMismatch] = useState(false);
  const plans = settings.data?.plans.filter((plan) => plan.enabled) ?? [];
  const validPlan = plans.some((plan) => plan.id === input.planId);
  const register = useMutation({
    mutationFn: async (values: RegisterInput) => {
      const { url } = useConnectionStore.getState();
      const { revision } = useAuthStore.getState();
      const send = async () => {
        const { data } = await api.post<HttpResponse<Session>>(
          usesWebSession(url) ? "/auth/web/register" : "/auth/register",
          { ...values, device: getDevice() },
        );
        if (
          url !== useConnectionStore.getState().url ||
          revision !== useAuthStore.getState().revision
        )
          throw new Error("SESSION_CHANGED");
        return data.data;
      };
      return usesWebSession(url) ? withWebSessionLock(send) : send();
    },
    onSuccess: async (session) => {
      useAuthStore.getState().authenticate(session);
      await navigate("/subscription", { replace: true });
    },
  });
  if (account) return <Navigate to={accountLanding(account)} replace />;
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{t("billing.register")}</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        {t("billing.registrationHelp")}
      </p>
      {settings.isPending ? (
        <p className="mt-5" role="status">
          {t("common.loading")}
        </p>
      ) : null}
      <Feedback
        error={
          settings.error ?? register.error ?? (mismatch ? new Error("PASSWORD_MISMATCH") : null)
        }
      />
      {settings.isError ? (
        <Button variant="outline" onClick={() => void settings.refetch()}>
          {t("common.retry")}
        </Button>
      ) : null}
      {settings.isSuccess &&
      settings.data.registrationEnabled &&
      settings.data.enabled &&
      plans.length > 0 ? (
        <form
          className="mt-7 grid gap-5"
          aria-busy={register.isPending}
          onSubmit={(event) => {
            event.preventDefault();
            setMismatch(input.password !== input.confirmation);
            if (input.password !== input.confirmation || !validPlan) return;
            register.mutate({ ...input, name: input.name.trim(), email: input.email.trim() });
          }}
        >
          <fieldset className="grid gap-5" disabled={register.isPending}>
            <FormField id="register-name" label={t("common.name")}>
              <Input
                id="register-name"
                value={input.name}
                onChange={(event) => setInput({ ...input, name: event.target.value })}
                required
                maxLength={100}
                autoComplete="name"
              />
            </FormField>
            <FormField id="register-email" label={t("auth.email")}>
              <Input
                id="register-email"
                type="email"
                value={input.email}
                onChange={(event) => setInput({ ...input, email: event.target.value })}
                required
                maxLength={254}
                autoComplete="email"
                autoCapitalize="none"
              />
            </FormField>
            <FormField id="register-plan" label={t("billing.registrationPlan")}>
              <Select
                name="planId"
                value={input.planId}
                onValueChange={(planId) => setInput({ ...input, planId })}
                required
                disabled={register.isPending}
              >
                <SelectTrigger id="register-plan" aria-describedby="register-plan-help">
                  <SelectValue placeholder={t("billing.choosePlan")} />
                </SelectTrigger>
                <SelectContent>
                  {plans.map((plan) => (
                    <SelectItem key={plan.id} value={plan.id}>
                      {plan.name} · {t("billing.monthCount", { count: plan.months })} ·{" "}
                      {new Intl.NumberFormat(i18n.language, {
                        style: "currency",
                        currency: plan.currency,
                      }).format(plan.amountCents / 100)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <p id="register-plan-help" className="-mt-3 text-sm leading-6 text-muted-foreground">
              {t("billing.registrationPlanHelp")}
            </p>
            <FormField id="register-password" label={t("auth.password")}>
              <PasswordInput
                id="register-password"
                value={input.password}
                onChange={(event) => setInput({ ...input, password: event.target.value })}
                required
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
              />
            </FormField>
            <p className="-mt-3 text-sm text-muted-foreground">{t("billing.passwordHelp")}</p>
            <FormField id="register-confirm" label={t("auth.confirm")}>
              <PasswordInput
                id="register-confirm"
                value={input.confirmation}
                onChange={(event) => setInput({ ...input, confirmation: event.target.value })}
                required
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
              />
            </FormField>
            <Button className="min-h-11" type="submit" disabled={!validPlan}>
              {t(register.isPending ? "billing.registering" : "billing.register")}
            </Button>
          </fieldset>
        </form>
      ) : settings.data ? (
        <p className="mt-5 text-sm text-muted-foreground">{t("billing.registrationDisabled")}</p>
      ) : null}
      <Button asChild variant="link" className="mt-5 px-0">
        <Link to="/login">{t("billing.backToLogin")}</Link>
      </Button>
    </>
  );
}
