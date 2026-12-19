import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, LoaderCircle, Server } from "lucide-react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { z } from "zod";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLogoutUser } from "@/features/auth/hooks/use-logout-user";
import { usesWebSession } from "@/features/auth/utils/web-session";
import { discoveryKey, useCheckServer } from "@/features/connection/hooks/use-discover-server";
import { normalizeServerUrl, serverUrlSchema } from "@/features/connection/utils/server-url";
import { queryClient } from "@/lib/query-client";
import { useAuthStore } from "@/stores/auth-store";
import { selectServerAddress, useConnectionStore } from "@/stores/connection-store";

const schema = z.object({ url: serverUrlSchema });

export function ConnectPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const current = useConnectionStore(selectServerAddress);
  const check = useCheckServer();
  const logout = useLogoutUser();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { url: current ?? window.location.origin },
  });

  async function connect({ url }: z.infer<typeof schema>) {
    form.clearErrors("root");
    try {
      const origin = normalizeServerUrl(url);
      const server = await check.mutateAsync(origin);
      const previous = useConnectionStore.getState();
      const sameServer = previous.identity === server.id;
      const sameSelection = sameServer && previous.selectedUrl === origin;
      if (!sameSelection) {
        if (previous.url !== origin || !sameServer) {
          if (useAuthStore.getState().session || usesWebSession(previous.url)) {
            await logout.mutateAsync().catch(() => undefined);
          }
          useAuthStore.getState().clear(true);
          await queryClient.cancelQueries();
          queryClient.clear();
        }
        previous.select(origin, server.id);
      }
      queryClient.setQueryData(discoveryKey(origin), server);
      await navigate(server.configured ? "/login" : "/setup/server", { replace: true });
    } catch (error) {
      form.setError("root", { message: error instanceof Error ? error.message : "GENERIC" });
    }
  }

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{t("connect.title")}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {t("connect.description")}
      </p>
      <form
        className="mt-7 grid gap-5"
        aria-busy={form.formState.isSubmitting}
        onSubmit={form.handleSubmit(connect)}
      >
        <FormField
          id="server-url"
          label={t("connect.url")}
          error={form.formState.errors.url ? t("errors.INVALID_URL") : undefined}
        >
          <div className="relative">
            <Server
              aria-hidden="true"
              className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted-foreground"
            />
            <Input
              id="server-url"
              className="h-11 pl-9"
              disabled={form.formState.isSubmitting}
              required
              autoCapitalize="none"
              placeholder="https://zynema.example.com"
              inputMode="url"
              autoComplete="url"
              spellCheck={false}
              aria-invalid={Boolean(form.formState.errors.url)}
              aria-describedby={`server-url-help${form.formState.errors.url ? " server-url-error" : ""}`}
              {...form.register("url")}
            />
          </div>
          <p id="server-url-help" className="text-xs leading-5 text-muted-foreground">
            {t("connect.urlHelp")}
          </p>
        </FormField>
        <Feedback
          error={
            check.error ??
            (form.formState.errors.root?.message
              ? new Error(form.formState.errors.root.message)
              : null)
          }
        />
        <Button type="submit" className="mt-1 h-11 w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? (
            <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" />
          ) : null}
          {t(form.formState.isSubmitting ? "connect.busy" : "authFlow.continue")}{" "}
          {!form.formState.isSubmitting ? <ArrowRight aria-hidden="true" /> : null}
        </Button>
      </form>
    </>
  );
}
