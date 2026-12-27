import { useState } from "react";
import { uuid } from "expo";
import { View } from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import { usePaymentDraft } from "./use-payment-draft";
import { evidenceValid, paymentFormReady, paymentPayload } from "./payment-utils";
import type { BillingSettings, PaymentDraft } from "./types";
import { errorMessage } from "@/lib/utils";

export function PaymentForm({
  settings,
  storageKey,
  pending,
  onSubmit,
}: {
  settings: BillingSettings;
  storageKey: string;
  pending: boolean;
  onSubmit: (draft: PaymentDraft) => Promise<void>;
}) {
  const { draft, update, clear, error, flush, retry } = usePaymentDraft(storageKey);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const plans = settings.plans.filter((plan) => plan.enabled);
  if (!draft)
    return (
      <View className="gap-3">
        <Text>
          {error
            ? "No se pudo recuperar el borrador. Reintenta para no perder tus datos."
            : "Cargando borrador…"}
        </Text>
        {error ? (
          <Button variant="outline" onPress={retry}>
            <Text>Reintentar borrador</Text>
          </Button>
        ) : null}
      </View>
    );
  const disabled = busy || pending;
  const ready = paymentFormReady(draft, settings);
  const destination = settings.destinations.find((item) => item.method === draft.method);
  const change = (patch: Partial<PaymentDraft>) => {
    setFailure(null);
    void update({ ...draft, ...patch, operationId: uuid.v4() }).catch(() => undefined);
  };
  const pick = async () => {
    setBusy(true);
    setFailure(null);
    try {
      await flush();
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: false,
        allowsEditing: false,
        quality: 1,
        legacy: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset || !evidenceValid(asset))
        throw new Error(
          "Selecciona una imagen JPEG, PNG o WebP de hasta 5 MiB. No se aceptan otros formatos.",
        );
      await update({
        ...draft,
        operationId: uuid.v4(),
        evidence: { uri: asset.uri, mimeType: asset.mimeType!, fileSize: asset.fileSize! },
      });
      setUnreadable(false);
    } catch (cause) {
      setFailure(
        cause instanceof Error ? cause.message : "No se pudo abrir el selector. Reintenta.",
      );
    } finally {
      setBusy(false);
    }
  };
  const submit = async () => {
    if (disabled || unreadable || !ready) return;
    setBusy(true);
    setFailure(null);
    try {
      paymentPayload(draft);
      // Persist the exact operation before leaving the app or starting a possibly ambiguous upload.
      await update(draft);
      setAttempted(true);
      await onSubmit(draft);
      await clear();
      setAttempted(false);
      setUnreadable(false);
    } catch (cause) {
      setFailure(
        cause instanceof Error && !("isAxiosError" in cause)
          ? cause.message
          : `${errorMessage(cause)} Tu borrador se conserva. Puedes reintentar el mismo envío. Si la imagen ya no está disponible, vuelve a seleccionarla.`,
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <View className="gap-4">
      <Text accessibilityRole="header" className="text-xl font-semibold">
        Informar un pago
      </Text>
      <Text className="text-muted-foreground">
        El envío no activa la cuenta automáticamente. El administrador verificará el ingreso.
      </Text>
      <Text>Período</Text>
      {plans.map((plan) => (
        <Button
          key={plan.id}
          variant={draft.planId === plan.id ? "default" : "outline"}
          disabled={disabled || attempted}
          accessibilityState={{ selected: draft.planId === plan.id }}
          onPress={() => change({ planId: plan.id })}
        >
          <Text>
            {plan.name} · {plan.months} {plan.months === 1 ? "mes" : "meses"} · S/{" "}
            {(plan.amountCents / 100).toFixed(2)}
          </Text>
        </Button>
      ))}
      {!plans.length ? <Text>No hay períodos disponibles.</Text> : null}
      <Text>Método usado</Text>
      {settings.methods.map((method) => (
        <Button
          key={method}
          variant={draft.method === method ? "default" : "outline"}
          disabled={disabled || attempted}
          accessibilityState={{ selected: draft.method === method }}
          onPress={() => change({ method })}
        >
          <Text>{method === "TRANSFER" ? "Transferencia" : method}</Text>
        </Button>
      ))}
      {destination ? (
        <View className="gap-2 rounded-lg border border-border p-4">
          <Text className="font-semibold">
            Datos para pagar ·{" "}
            {destination.method === "TRANSFER" ? "Transferencia bancaria" : destination.method}
          </Text>
          <Text selectable>Titular: {destination.holder}</Text>
          {destination.method === "TRANSFER" ? (
            <>
              <Text selectable>Banco: {destination.bank}</Text>
              <Text selectable>Cuenta o CCI: {destination.account}</Text>
            </>
          ) : (
            <Text selectable>Celular: {destination.phone}</Text>
          )}
          <Text className="text-sm text-muted-foreground">
            Verifica el destinatario antes de pagar. El envío no activa tu cuenta automáticamente.
          </Text>
        </View>
      ) : (
        <Text>Selecciona un método con datos para recibir el pago.</Text>
      )}
      <Text>Número de operación</Text>
      <Input
        accessibilityLabel="Número de operación"
        value={draft.reference}
        onChangeText={(reference) => change({ reference })}
        editable={!disabled && !attempted}
        maxLength={200}
        autoCorrect={false}
      />
      <Text>Imagen del comprobante (obligatoria) · JPEG, PNG o WebP · máximo 5 MiB</Text>
      {draft.evidence ? (
        <View className="gap-3">
          <Image
            source={{ uri: draft.evidence.uri }}
            style={{ width: "100%", height: 180 }}
            contentFit="contain"
            accessibilityLabel="Vista previa de la evidencia"
            onError={() => setUnreadable(true)}
          />
          {unreadable ? (
            <Text accessibilityRole="alert" className="text-destructive">
              Esta imagen ya no está disponible. Vuelve a seleccionarla antes de enviar.
            </Text>
          ) : null}
          <Button
            variant="outline"
            disabled={disabled || attempted}
            onPress={() => {
              change({ evidence: null });
              setUnreadable(false);
            }}
          >
            <Text>Quitar imagen</Text>
          </Button>
        </View>
      ) : null}
      <Button variant="outline" disabled={disabled || attempted} onPress={() => void pick()}>
        <Text>{draft.evidence ? "Cambiar imagen" : "Seleccionar imagen"}</Text>
      </Button>
      <Text>Observaciones (opcional)</Text>
      <Input
        accessibilityLabel="Observaciones opcionales"
        value={draft.notes}
        onChangeText={(notes) => change({ notes })}
        editable={!disabled && !attempted}
        maxLength={2000}
        multiline
      />
      {error ? (
        <Text accessibilityRole="alert" className="text-destructive">
          No se pudo guardar el borrador. Reintenta guardarlo antes de salir.
        </Text>
      ) : null}
      {failure ? (
        <Text accessibilityRole="alert" className="text-destructive">
          {failure}
        </Text>
      ) : null}
      {pending ? (
        <Text>
          Ya tienes una solicitud pendiente. Espera la revisión o cancélala antes de enviar otra.
        </Text>
      ) : null}
      <Button disabled={disabled || unreadable || !ready} onPress={() => void submit()}>
        <Text>
          {busy
            ? "Procesando…"
            : attempted
              ? "Reintentar el mismo envío"
              : "Enviar solicitud para revisión"}
        </Text>
      </Button>
      {attempted ? (
        <>
          <Text className="text-muted-foreground">
            El envío pudo haber llegado. Revisa el historial antes de cambiar datos; el reintento
            conserva el mismo identificador.
          </Text>
          <Button
            variant="ghost"
            disabled={busy || pending}
            onPress={() => {
              setAttempted(false);
            }}
          >
            <Text>Editar borrador (puede requerir revisión del administrador)</Text>
          </Button>
        </>
      ) : null}
    </View>
  );
}
