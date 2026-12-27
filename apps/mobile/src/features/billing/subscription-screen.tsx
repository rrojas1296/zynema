import { useState } from "react";
import { Platform, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Screen } from "@/components/shared/screen";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { GradientPanel } from "@/components/ui/gradient-surface";
import { useBillingScope, useBillingSettings, useSubscription } from "./hooks";
import { androidBillingAllowed, draftKey } from "./payment-utils";
import { subscriptionIsCurrent } from "./access";
import { fetchRequests, submitPayment } from "./services";
import { PaymentForm } from "./payment-form";
import { RequestsList } from "./requests-list";
import { signOut } from "@/lib/session";
import { errorMessage } from "@/lib/utils";
import { assertCurrentSession } from "@/features/auth/services/auth-transport";
import type { BillingSettings, PaymentDraft } from "./types";

function AndroidBilling({ settings }: { settings: BillingSettings }) {
  const scope = useBillingScope();
  const subscription = useSubscription();
  const requests = useQuery({
    queryKey: [...scope.root, "requests"],
    enabled: scope.enabled,
    retry: false,
    refetchInterval: 30_000,
    refetchOnWindowFocus: "always",
    queryFn: async ({ signal }) => {
      const owner = scope.capture();
      const result = await fetchRequests(signal);
      assertCurrentSession(owner);
      return result;
    },
  });
  const refresh = () => Promise.all([requests.refetch(), subscription.refetch()]);
  const submit = async (draft: PaymentDraft) => {
    const owner = scope.capture();
    try {
      await submitPayment(draft);
      assertCurrentSession(owner);
    } finally {
      if (!owner.signal.aborted) void refresh();
    }
  };
  if (!scope.server || !scope.account) return null;
  return (
    <View className="gap-8">
      <View className="gap-3">
        {requests.isPending ? <Text>Cargando solicitudes…</Text> : null}
        {requests.isError ? (
          <Text accessibilityRole="alert" className="text-destructive">
            No se pudo consultar el historial. Reintenta antes de enviar otro pago.
          </Text>
        ) : null}
        <Button variant="outline" disabled={requests.isFetching} onPress={() => void refresh()}>
          <Text>{requests.isFetching ? "Actualizando…" : "Actualizar solicitudes y estado"}</Text>
        </Button>
        {requests.data ? <RequestsList requests={requests.data} refresh={refresh} /> : null}
      </View>
      {subscription.data?.status !== "unlimited" ? (
        <PaymentForm
          settings={settings}
          storageKey={draftKey(scope.server.id, scope.server.url, scope.account.id)}
          pending={!requests.isSuccess || requests.data.some((r) => r.status === "PENDING")}
          onSubmit={submit}
        />
      ) : null}
    </View>
  );
}
export function SubscriptionScreen() {
  const scope = useBillingScope();
  const subscription = useSubscription();
  const settings = useBillingSettings();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const allowed =
    subscription.isSuccess && subscriptionIsCurrent(subscription.data, subscription.dataUpdatedAt);
  const android = !settings.isError && androidBillingAllowed(Platform.OS, settings.data);
  const status = subscription.data?.status;
  return (
    <Screen>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-6 px-6 py-8"
        contentContainerStyle={{ paddingBottom: 48 }}
      >
        <Text accessibilityRole="header" className="text-3xl font-bold">
          Estado de la cuenta
        </Text>
        <Text className="text-muted-foreground">{scope.account?.email}</Text>
        <GradientPanel className="gap-4 p-5" radius={16}>
          {subscription.isPending ? (
            <Text>Comprobando acceso…</Text>
          ) : subscription.isError ? (
            <Text accessibilityRole="alert" className="text-destructive">
              No se pudo comprobar la suscripción. El catálogo permanece bloqueado hasta verificar
              el estado.
            </Text>
          ) : (
            <>
              <Text className="text-xl font-semibold">
                {status === "pending"
                  ? "Pendiente de activación"
                  : status === "expired" || !allowed
                    ? "Suscripción vencida"
                    : status === "unlimited"
                      ? "Acceso sin vencimiento"
                      : `${subscription.data.daysRemaining} días restantes`}
              </Text>
              {subscription.data.expiresAt ? (
                <Text>
                  Vencimiento: {new Date(subscription.data.expiresAt).toLocaleDateString()}
                </Text>
              ) : null}
              {!allowed ? (
                <Text className="text-muted-foreground">
                  Tu cuenta aún no tiene acceso al catálogo. Contacta al administrador si necesitas
                  ayuda.
                </Text>
              ) : null}
            </>
          )}
          <Button
            variant="outline"
            disabled={subscription.isFetching}
            onPress={() => void subscription.refetch()}
          >
            <Text>{subscription.isFetching ? "Comprobando…" : "Actualizar estado"}</Text>
          </Button>
          {allowed ? (
            <Button onPress={() => router.replace("/profiles")}>
              <Text>Ir a los perfiles</Text>
            </Button>
          ) : null}
        </GradientPanel>
        {Platform.OS === "android" && settings.isPending ? (
          <Text>Cargando opciones de la cuenta…</Text>
        ) : null}
        {Platform.OS === "android" && settings.isError ? (
          <View className="gap-3">
            <Text accessibilityRole="alert">No se pudo cargar la configuración del servidor.</Text>
            <Button variant="outline" onPress={() => void settings.refetch()}>
              <Text>Reintentar configuración</Text>
            </Button>
          </View>
        ) : null}
        {android && settings.data ? (
          <AndroidBilling key={JSON.stringify(scope.root)} settings={settings.data} />
        ) : null}
        {failure ? (
          <Text accessibilityRole="alert" className="text-destructive">
            {errorMessage(failure)}
          </Text>
        ) : null}
        <Button
          variant="ghost"
          disabled={busy}
          onPress={() => {
            setBusy(true);
            setFailure(null);
            void signOut()
              .catch(setFailure)
              .finally(() => setBusy(false));
          }}
        >
          <Text>{busy ? "Cerrando sesión…" : "Cerrar sesión"}</Text>
        </Button>
      </ScrollView>
    </Screen>
  );
}
