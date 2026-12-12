import { View } from "react-native";
import { useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/features/auth/components/password-input";
import { useChangePassword } from "@/features/auth/hooks/use-change-password";
import { useSignOut } from "@/features/auth/hooks/use-sign-out";
import { changePasswordSchema } from "@/features/auth/schemas/auth.schema";
import { authErrorMessage } from "@/features/auth/utils/auth-error";
import type { ChangePasswordInput } from "@/types/auth";

export function ChangePasswordScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const change = useChangePassword();
  const logout = useSignOut();
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", password: "", confirmation: "" },
  });
  const pending = change.isPending || logout.isPending;
  const submit = handleSubmit((input) =>
    change.mutate(input, {
      onSuccess: () => {
        reset();
        router.replace("/");
      },
    }),
  );
  const fields = [
    {
      name: "currentPassword",
      label: t("auth.currentPassword", { defaultValue: "Contraseña actual" }),
    },
    { name: "password", label: t("auth.newPassword", { defaultValue: "Nueva contraseña" }) },
    {
      name: "confirmation",
      label: t("auth.confirmPassword", { defaultValue: "Confirmar contraseña" }),
    },
  ] as const;
  const failure = change.error ?? logout.error;
  return (
    <AuthShell>
      <View className="gap-6">
        <Text className="text-3xl font-bold">
          {t("auth.changePassword", { defaultValue: "Cambia tu contraseña" })}
        </Text>
        <Text className="text-muted-foreground">
          {t("auth.passwordPolicy", {
            defaultValue:
              "Debes cambiar tu contraseña para continuar. Usa entre 12 y 128 caracteres y evita contraseñas comunes.",
          })}
        </Text>
        {fields.map(({ name, label }) => (
          <View key={name} className="gap-2">
            <Text>{label}</Text>
            <Controller
              control={control}
              name={name}
              render={({ field }) => (
                <PasswordInput
                  accessibilityLabel={label}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  autoComplete={name === "currentPassword" ? "current-password" : "new-password"}
                  textContentType={name === "currentPassword" ? "password" : "newPassword"}
                  maxLength={128}
                  editable={!pending}
                  returnKeyType={name === "confirmation" ? "go" : "next"}
                  onSubmitEditing={() => {
                    if (name === "confirmation" && !pending) void submit();
                  }}
                />
              )}
            />
            {errors[name] ? (
              <Text className="text-destructive" accessibilityRole="alert">
                {name === "confirmation" && errors[name]?.message === "PASSWORD_MISMATCH"
                  ? t("auth.passwordMismatch", { defaultValue: "Las contraseñas no coinciden." })
                  : name === "currentPassword"
                    ? t("auth.passwordRequired", { defaultValue: "Introduce tu contraseña." })
                    : t("auth.passwordLength", { defaultValue: "Usa entre 12 y 128 caracteres." })}
              </Text>
            ) : null}
          </View>
        ))}
        {failure ? (
          <Text className="text-destructive" accessibilityRole="alert">
            {authErrorMessage(failure)}
          </Text>
        ) : null}
        <Button disabled={pending} onPress={() => void submit()}>
          <Text>{change.isPending ? t("common.loading") : t("common.continue")}</Text>
        </Button>
        <Button variant="ghost" disabled={pending} onPress={() => logout.mutate()}>
          <Text>{t("profile.logout")}</Text>
        </Button>
      </View>
    </AuthShell>
  );
}
