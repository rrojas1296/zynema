import { Platform, View } from "react-native";
import { router } from "expo-router";
import { useBillingSettings } from "@/features/billing/hooks";
import { registrationAllowed } from "@/features/billing/payment-utils";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/features/auth/components/password-input";
import { useLogin } from "@/features/auth/hooks/use-login";
import { useDisconnectServer } from "@/features/auth/hooks/use-sign-out";
import { loginSchema } from "@/features/auth/schemas/auth.schema";
import { authErrorMessage } from "@/features/auth/utils/auth-error";
import { useServerStore } from "@/stores/server-store";
import { useAuthStore } from "@/stores/auth-store";

type FormInput = z.input<typeof loginSchema>;
type FormOutput = z.output<typeof loginSchema>;
export function LoginScreen() {
  const { t } = useTranslation();
  const server = useServerStore((state) => state.activeServer);
  const login = useLogin();
  const billing = useBillingSettings();
  const canRegister = !billing.isError && registrationAllowed(Platform.OS, billing.data);
  const disconnect = useDisconnectServer();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const transitioning = useAuthStore((state) => state.transitioning);
  const sessionError = useAuthStore((state) => state.error);
  const pending = login.isPending || disconnect.isPending || transitioning;
  // The root auth guard leaves this screen as soon as the session is committed.
  const submit = handleSubmit((input) => login.mutate(input));
  const failure = login.error ?? disconnect.error ?? sessionError;
  return (
    <AuthShell>
      <View className="gap-6">
        <View className="gap-2">
          <Text className="text-3xl font-bold">
            {t("auth.login", { defaultValue: "Iniciar sesión" })}
          </Text>
          <Text className="text-muted-foreground">{server?.name}</Text>
          <Text className="text-xs text-muted-foreground" selectable>
            {server?.url}
          </Text>
        </View>
        <View className="gap-2">
          <Text>{t("auth.email", { defaultValue: "Correo electrónico" })}</Text>
          <Controller
            control={control}
            name="email"
            render={({ field }) => (
              <Input
                accessibilityLabel={t("auth.email", { defaultValue: "Correo electrónico" })}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                maxLength={254}
                editable={!pending}
                returnKeyType="next"
              />
            )}
          />
          {errors.email ? (
            <Text className="text-destructive" accessibilityRole="alert">
              {t("auth.invalidEmail", { defaultValue: "Introduce un correo válido." })}
            </Text>
          ) : null}
        </View>
        <View className="gap-2">
          <Text>{t("auth.password", { defaultValue: "Contraseña" })}</Text>
          <Controller
            control={control}
            name="password"
            render={({ field }) => (
              <PasswordInput
                accessibilityLabel={t("auth.password", { defaultValue: "Contraseña" })}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                autoComplete="current-password"
                textContentType="password"
                maxLength={128}
                editable={!pending}
                returnKeyType="go"
                onSubmitEditing={() => {
                  if (!pending) void submit();
                }}
              />
            )}
          />
          {errors.password ? (
            <Text className="text-destructive" accessibilityRole="alert">
              {t("auth.passwordRequired", { defaultValue: "Introduce tu contraseña." })}
            </Text>
          ) : null}
        </View>
        {failure ? (
          <Text className="text-destructive" accessibilityRole="alert">
            {authErrorMessage(failure)}
          </Text>
        ) : null}
        <Button disabled={pending || !server} onPress={() => void submit()}>
          <Text>
            {login.isPending || transitioning
              ? t("common.loading")
              : t("auth.login", { defaultValue: "Iniciar sesión" })}
          </Text>
        </Button>
        <Button variant="ghost" disabled={pending} onPress={() => disconnect.mutate()}>
          <Text>{t("profile.switchServer")}</Text>
        </Button>
        {canRegister ? (
          <Button
            variant="outline"
            disabled={pending}
            onPress={() => router.push("/(auth)/register")}
          >
            <Text>Crear cuenta</Text>
          </Button>
        ) : null}
        <Text className="text-center text-xs text-muted-foreground">
          {t("auth.noRegistration", {
            defaultValue: "Usa la cuenta que te ha proporcionado el administrador del servidor.",
          })}
        </Text>
      </View>
    </AuthShell>
  );
}
