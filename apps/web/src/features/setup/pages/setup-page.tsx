import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, Check, LoaderCircle } from "lucide-react";
import { FormProvider, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { getDevice } from "@/features/auth/utils/device";
import { discoveryKey } from "@/features/connection/hooks/use-discover-server";
import { SetupAdminFields } from "@/features/setup/components/setup-admin-fields";
import { SetupServerFields } from "@/features/setup/components/setup-server-fields";
import { SetupStorageFields } from "@/features/setup/components/setup-storage-fields";
import { SetupStepIndicator } from "@/features/setup/components/setup-step-indicator";
import { SetupReview } from "@/features/setup/components/setup-review";
import { useCompleteSetup } from "@/features/setup/hooks/use-complete-setup";
import {
  adminFields,
  buildCredentials,
  serverFields,
  setupDefaults,
  setupSteps,
} from "@/features/setup/schemas/setup-form";
import type { SetupForm, SetupStep } from "@/features/setup/schemas/setup-form";
import { completeSetupService } from "@/features/setup/services/setup-services";
import { queryClient } from "@/lib/query-client";
import { useAuthStore } from "@/stores/auth-store";
import { useConnectionStore } from "@/stores/connection-store";

const forms = { server: SetupServerFields, admin: SetupAdminFields, storage: SetupStorageFields };

export function SetupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { step } = useParams<{ step: string }>();
  const heading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  useEffect(() => {
    if (previousStep.current !== step) heading.current?.focus();
    previousStep.current = step;
  }, [step]);
  const form = useForm<SetupForm>({ defaultValues: setupDefaults });
  const complete = useCompleteSetup();
  const current = setupSteps.find((candidate) => candidate === step);
  if (!current) return <Navigate to="/setup/server" replace />;
  if (current !== "server" && !serverFields.safeParse(form.getValues()).success)
    return <Navigate to="/setup/server" replace />;
  const index = setupSteps.indexOf(current);
  const Fields = current === "review" ? null : forms[current];

  async function submit(values: SetupForm, current: SetupStep) {
    form.clearErrors("root");
    try {
      if (current === "server") serverFields.parse(values);
      if (current === "admin" || current === "review") {
        adminFields.parse(values);
        if (values.password !== values.confirmation) throw new Error("PASSWORD_MISMATCH");
      }
      if (current === "storage") buildCredentials(values);
      if (current !== "review") {
        await navigate(`/setup/${setupSteps[index + 1]}`);
        return;
      }
      const result = await complete.mutateAsync(() =>
        completeSetupService(
          {
            server: {
              name: values.serverName,
              description: values.description || undefined,
              logo: values.logo || undefined,
            },
            admin: {
              name: values.adminName,
              email: values.email,
              password: values.password,
              confirmation: values.confirmation,
            },
            storage: { name: values.storageName, credentials: buildCredentials(values) },
            device: getDevice(),
          },
          values.token,
        ),
      );
      const url = useConnectionStore.getState().url;
      if (url) {
        useConnectionStore.getState().select(url, result.data.server.id);
        queryClient.setQueryData(discoveryKey(url), result.data.server);
      }
      useAuthStore.getState().authenticate(result.data);
      form.reset();
      await navigate("/admin", { replace: true });
    } catch (error) {
      form.setError("root", {
        message:
          error instanceof Error && error.message === "PASSWORD_MISMATCH"
            ? "PASSWORD_MISMATCH"
            : "VALIDATION_FAILED",
      });
    }
  }

  return (
    <FormProvider {...form}>
      <header className="mb-7">
        <h1 className="text-3xl font-semibold tracking-tight">{t("setup.title")}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("setup.intro")}</p>
      </header>
      <SetupStepIndicator current={current} busy={form.formState.isSubmitting} />
      <section className="pt-7" aria-labelledby="setup-step-title">
        <div className="mb-6">
          <p className="mb-2 text-xs text-muted-foreground">
            {t("setup.step", { step: index + 1 })}
          </p>
          <h2
            id="setup-step-title"
            ref={heading}
            tabIndex={-1}
            className="rounded-sm text-xl font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t(`setup.${current}`)}
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {t(`setup.${current}Help`)}
          </p>
        </div>
        <form
          className="grid gap-5"
          aria-busy={form.formState.isSubmitting}
          onSubmit={form.handleSubmit((values) => submit(values, current))}
        >
          <fieldset className="grid min-w-0 gap-5" disabled={form.formState.isSubmitting}>
            <legend className="sr-only">{t(`setup.${current}`)}</legend>
            {Fields ? <Fields /> : <SetupReview />}
          </fieldset>
          <Feedback
            error={
              complete.error ??
              (form.formState.errors.root?.message
                ? new Error(form.formState.errors.root.message)
                : null)
            }
          />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
            {form.formState.isSubmitting ? (
              <Button type="button" variant="ghost" disabled>
                <ArrowLeft aria-hidden="true" />
                {t(index ? "setup.previous" : "connect.switch")}
              </Button>
            ) : (
              <Button asChild variant="ghost">
                <Link to={index ? `/setup/${setupSteps[index - 1]}` : "/connect"}>
                  <ArrowLeft aria-hidden="true" />
                  {t(index ? "setup.previous" : "connect.switch")}
                </Link>
              </Button>
            )}
            <Button type="submit" className="ml-auto" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? (
                <LoaderCircle
                  className="animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : null}
              {t(
                current === "review"
                  ? form.formState.isSubmitting
                    ? "setup.busy"
                    : "setup.finish"
                  : "setup.next",
              )}
              {!form.formState.isSubmitting ? (
                current === "review" ? (
                  <Check aria-hidden="true" />
                ) : (
                  <ArrowRight aria-hidden="true" />
                )
              ) : null}
            </Button>
          </div>
        </form>
      </section>
    </FormProvider>
  );
}
