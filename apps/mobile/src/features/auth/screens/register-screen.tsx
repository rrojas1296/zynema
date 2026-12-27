import { useState } from "react";
import { Platform, View } from "react-native";
import { Redirect, router } from "expo-router";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { PasswordInput } from "@/features/auth/components/password-input";
import { useLogin } from "@/features/auth/hooks/use-login";
import { useBillingSettings } from "@/features/billing/hooks";
import { registrationAllowed } from "@/features/billing/payment-utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { errorMessage } from "@/lib/utils";

export function RegisterScreen() {
  const settings = useBillingSettings();
  const registration = useLogin(true);
  const [name, setName] = useState("");
  const [planId, setPlanId] = useState("");
  const plans = settings.data?.plans.filter((plan) => plan.enabled) ?? [];
  const validPlan = plans.some((plan) => plan.id === planId);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [validation, setValidation] = useState("");
  if (!settings.isPending && (settings.isError || !registrationAllowed(Platform.OS, settings.data)))
    return <Redirect href="/(auth)/login" />;
  const submit = () => {
    if (
      !registrationAllowed(Platform.OS, settings.data) ||
      settings.isError ||
      registration.isPending
    )
      return;
    if (
      !validPlan ||
      !name.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      password.length < 12 ||
      password !== confirmation
    ) {
      setValidation(
        "Elige un período y completa tu nombre y correo. Usa al menos 12 caracteres y confirma la misma contraseña.",
      );
      return;
    }
    setValidation("");
    registration.mutate({ name: name.trim(), email: email.trim(), password, confirmation, planId });
  };
  const busy = registration.isPending || settings.isPending;
  return (
    <AuthShell>
      <View className="gap-5">
        <Text accessibilityRole="header" className="text-3xl font-bold">
          Crear cuenta
        </Text>
        <Text className="text-muted-foreground">
          Tu cuenta quedará pendiente de activación. El administrador revisará tu solicitud antes de
          habilitar el catálogo.
        </Text>
        <Text>Nombre</Text>
        <Input
          accessibilityLabel="Nombre"
          value={name}
          onChangeText={setName}
          maxLength={100}
          editable={!busy}
          autoComplete="name"
        />
        <Text>Correo electrónico</Text>
        <Input
          accessibilityLabel="Correo electrónico"
          value={email}
          onChangeText={setEmail}
          maxLength={254}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy}
          autoComplete="email"
        />
        <Text>¿Por cuántos meses quieres suscribirte?</Text>
        {plans.map((plan) => (
          <Button
            key={plan.id}
            variant={planId === plan.id ? "default" : "outline"}
            disabled={busy}
            accessibilityState={{ selected: planId === plan.id }}
            onPress={() => setPlanId(plan.id)}
          >
            <Text>
              {plan.name} · {plan.months} {plan.months === 1 ? "mes" : "meses"} · S/{" "}
              {(plan.amountCents / 100).toFixed(2)}
            </Text>
          </Button>
        ))}
        <Text className="text-muted-foreground">
          La elección se comunicará al administrador. No es un pago ni activa tu cuenta.
        </Text>
        {!plans.length && !settings.isPending ? (
          <Text>No hay períodos disponibles. Contacta al administrador.</Text>
        ) : null}
        <Text>Contraseña</Text>
        <PasswordInput
          accessibilityLabel="Contraseña"
          value={password}
          onChangeText={setPassword}
          maxLength={128}
          editable={!busy}
          autoComplete="new-password"
        />
        <Text>Confirmar contraseña</Text>
        <PasswordInput
          accessibilityLabel="Confirmar contraseña"
          value={confirmation}
          onChangeText={setConfirmation}
          maxLength={128}
          editable={!busy}
          autoComplete="new-password"
          onSubmitEditing={submit}
        />
        {validation || registration.error ? (
          <Text accessibilityRole="alert" className="text-destructive">
            {validation || errorMessage(registration.error)}
          </Text>
        ) : null}
        <Button disabled={busy || !validPlan} onPress={submit}>
          <Text>{busy ? "Creando cuenta…" : "Crear cuenta"}</Text>
        </Button>
        <Button variant="ghost" disabled={busy} onPress={() => router.replace("/(auth)/login")}>
          <Text>Volver a iniciar sesión</Text>
        </Button>
      </View>
    </AuthShell>
  );
}
