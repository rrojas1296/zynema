import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Server } from "lucide-react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { z } from "zod";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLogoutUser } from "@/features/auth/hooks/use-logout-user";
import { discoveryKey, useCheckServer } from "@/features/connection/hooks/use-discover-server";
import { normalizeServerUrl, serverUrlSchema } from "@/features/connection/utils/server-url";
import { queryClient } from "@/lib/query-client";
import { useAuthStore } from "@/stores/auth-store";
import { useConnectionStore } from "@/stores/connection-store";

const schema = z.object({ url: serverUrlSchema });

export function ConnectPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const current = useConnectionStore((state) => state.url);
  const check = useCheckServer();
  const logout = useLogoutUser();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { url: current ?? "" },
  });

  async function connect({ url }: z.infer<typeof schema>) {
    form.clearErrors("root");
    try {
      const origin = normalizeServerUrl(url);
      const server = await check.mutateAsync(origin);
      if (useAuthStore.getState().session) await logout.mutateAsync().catch(() => undefined);
      useAuthStore.getState().clear();
      await queryClient.cancelQueries();
      queryClient.clear();
      useConnectionStore.getState().select(origin, server.id);
      queryClient.setQueryData(discoveryKey(origin), server);
      await navigate(server.configured ? "/login" : "/setup/server", { replace: true });
    } catch (error) {
      form.setError("root", { message: error instanceof Error ? error.message : "GENERIC" });
    }
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{t("connect.title")}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {t("connect.description")}
      </p>
      <form className="mt-7 grid gap-4" onSubmit={form.handleSubmit(connect)}>
        <FormField
          id="server-url"
          label={t("connect.url")}
          error={form.formState.errors.url ? t("errors.INVALID_URL") : undefined}
        >
          <div className="relative">
            <Server
              aria-hidden="true"
              className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
            />
            <Input
              id="server-url"
              className="pl-9"
              placeholder="http://localhost:8000"
              inputMode="url"
              autoComplete="url"
              spellCheck={false}
              aria-invalid={Boolean(form.formState.errors.url)}
              aria-describedby={form.formState.errors.url ? "server-url-error" : undefined}
              {...form.register("url")}
            />
          </div>
        </FormField>
        <Feedback
          error={
            check.error ??
            (form.formState.errors.root?.message
              ? new Error(form.formState.errors.root.message)
              : null)
          }
        />
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {t(form.formState.isSubmitting ? "connect.busy" : "connect.submit")}{" "}
          <ArrowRight aria-hidden="true" />
        </Button>
      </form>
    </>
  );
}
