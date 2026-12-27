import { useState } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { GradientPanel } from "@/components/ui/gradient-surface";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/utils";
import { assertCurrentSession } from "@/features/auth/services/auth-transport";
import { useBillingScope } from "./hooks";
import { fetchEvidence } from "./services";
import type { BillingRequest } from "./types";

const labels = {
  PENDING: "Pendiente de revisión",
  APPROVED: "Aprobada",
  REJECTED: "Rechazada",
  CANCELLED: "Cancelada",
};
export function RequestsList({
  requests,
  refresh,
}: {
  requests: BillingRequest[];
  refresh: () => Promise<unknown>;
}) {
  const scope = useBillingScope();
  const [imageId, setImageId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const evidence = useQuery({
    queryKey: [...scope.root, "evidence", imageId],
    enabled: Boolean(imageId),
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const owner = scope.capture();
      const uri = await fetchEvidence(imageId!, signal);
      assertCurrentSession(owner);
      return uri;
    },
  });
  const cancel = async (id: string) => {
    setBusy(id);
    setFailure(null);
    try {
      const owner = scope.capture();
      await api.post(`/billing/requests/${encodeURIComponent(id)}/cancel`);
      assertCurrentSession(owner);
      await refresh();
    } catch (cause) {
      setFailure(cause);
    } finally {
      setBusy(null);
    }
  };
  return (
    <View className="gap-4">
      <Text accessibilityRole="header" className="text-xl font-semibold">
        Mis solicitudes
      </Text>
      {!requests.length ? (
        <Text className="text-muted-foreground">Todavía no has enviado solicitudes.</Text>
      ) : null}
      {failure ? (
        <Text accessibilityRole="alert" className="text-destructive">
          {errorMessage(failure)}
        </Text>
      ) : null}
      {requests.map((request) => (
        <GradientPanel key={request.id} className="gap-3 p-4" radius={16}>
          <Text className="font-semibold">
            {request.planName} · S/ {(request.amountCents / 100).toFixed(2)}
          </Text>
          <Text>{labels[request.status]}</Text>
          <Text selectable className="text-sm text-muted-foreground">
            {request.reference} · {new Date(request.createdAt).toLocaleString()}
          </Text>
          {request.reviewReason ? (
            <Text selectable>Motivo de revisión: {request.reviewReason}</Text>
          ) : null}
          {request.newExpiresAt ? (
            <Text>Vencimiento: {new Date(request.newExpiresAt).toLocaleDateString()}</Text>
          ) : null}
          {request.status === "PENDING" ? (
            <Button
              variant="outline"
              disabled={Boolean(busy)}
              onPress={() => void cancel(request.id)}
            >
              <Text>{busy === request.id ? "Cancelando…" : "Cancelar solicitud"}</Text>
            </Button>
          ) : null}
          {request.hasEvidence ? (
            <Button
              variant="ghost"
              disabled={Boolean(busy)}
              onPress={() => setImageId(imageId === request.id ? null : request.id)}
            >
              <Text>{imageId === request.id ? "Cerrar evidencia" : "Ver evidencia privada"}</Text>
            </Button>
          ) : null}
          {imageId === request.id ? (
            <>
              {evidence.isPending ? <Text>Cargando imagen privada…</Text> : null}
              {evidence.isError ? (
                <>
                  <Text accessibilityRole="alert" className="text-destructive">
                    {errorMessage(evidence.error)}
                  </Text>
                  <Button variant="outline" onPress={() => void evidence.refetch()}>
                    <Text>Reintentar imagen</Text>
                  </Button>
                </>
              ) : null}
              {evidence.data ? (
                <Image
                  source={{ uri: evidence.data }}
                  style={{ width: "100%", height: 280 }}
                  contentFit="contain"
                  cachePolicy="none"
                  accessibilityLabel="Evidencia privada de la solicitud"
                />
              ) : null}
            </>
          ) : null}
        </GradientPanel>
      ))}
    </View>
  );
}
