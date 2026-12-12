import { useState } from "react";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { authErrorMessage } from "@/features/auth/utils/auth-error";
import { useConnectServer } from "@/features/servers/hooks/use-connect-server";
import { useServerStore } from "@/stores/server-store";

const formSchema = z.object({ url: z.string().trim().min(1).max(2048) });
type FormInput = z.infer<typeof formSchema>;
export function ServerScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const servers = useServerStore((state) => state.servers);
  const [allowLocalHttp, setAllowLocalHttp] = useState(false);
  const connect = useConnectServer();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormInput>({ resolver: zodResolver(formSchema), defaultValues: { url: "" } });
  const submit = handleSubmit(({ url }) =>
    connect.mutate({ url, allowLocalHttp }, { onSuccess: () => router.replace("/") }),
  );
  return (
    <AuthShell>
      <View className="gap-7">
        <View className="gap-3">
          <Text className="text-4xl font-bold">
            {t("servers.title", { defaultValue: "Tu cine. Tu servidor." })}
          </Text>
          <Text className="text-muted-foreground">
            {t("servers.description", {
              defaultValue:
                "Conecta con tu servidor Zynema. Verificaremos su identidad antes de pedirte credenciales.",
            })}
          </Text>
        </View>
        <View className="gap-3">
          <Text>{t("servers.address", { defaultValue: "Dirección del servidor" })}</Text>
          <Controller
            control={control}
            name="url"
            render={({ field }) => (
              <Input
                accessibilityLabel={t("servers.address", {
                  defaultValue: "Dirección del servidor",
                })}
                placeholder="https://zynema.example.com"
                value={field.value}
                onChangeText={(value) => {
                  field.onChange(value);
                  setAllowLocalHttp(false);
                  connect.reset();
                }}
                onBlur={field.onBlur}
                keyboardType="url"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                maxLength={2048}
                editable={!connect.isPending}
                returnKeyType="go"
                onSubmitEditing={() => {
                  if (!connect.isPending) void submit();
                }}
              />
            )}
          />
          {errors.url ? (
            <Text className="text-destructive" accessibilityRole="alert">
              {t("servers.invalidAddress", { defaultValue: "Introduce una dirección válida." })}
            </Text>
          ) : null}
          <Button
            variant="ghost"
            disabled={connect.isPending}
            onPress={() => setAllowLocalHttp((value) => !value)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: allowLocalHttp }}
          >
            <Text className="flex-1 text-sm">
              {allowLocalHttp ? "✓ " : "○ "}
              {t("servers.localHttpConsent", {
                defaultValue: "Permitir HTTP sin cifrar solo para esta dirección local",
              })}
            </Text>
          </Button>
          <Text className="text-xs text-muted-foreground">
            {t("servers.httpWarning", {
              defaultValue:
                "HTTPS es lo recomendado. HTTP expone tus credenciales en la red local y puede estar bloqueado por el sistema operativo.",
            })}
          </Text>
        </View>
        {connect.error ? (
          <Text className="text-destructive" accessibilityRole="alert">
            {authErrorMessage(connect.error)}
          </Text>
        ) : null}
        <Button disabled={connect.isPending} onPress={() => void submit()}>
          <Text>
            {connect.isPending
              ? t("servers.verifying", { defaultValue: "Verificando servidor…" })
              : t("servers.connect", { defaultValue: "Conectar servidor" })}
          </Text>
        </Button>
        {servers.length > 0 ? (
          <View className="gap-3">
            <Text className="text-lg font-semibold">
              {t("servers.recent", { defaultValue: "Servidores recientes" })}
            </Text>
            {servers.map((server) => (
              <Button
                key={`${server.url}|${server.id}`}
                variant="outline"
                className="items-start"
                disabled={connect.isPending}
                onPress={() =>
                  connect.mutate(
                    { url: server.url, expectedId: server.id },
                    { onSuccess: () => router.replace("/") },
                  )
                }
              >
                <View className="flex-1 gap-1">
                  <Text>{server.name}</Text>
                  <Text className="text-xs text-muted-foreground" numberOfLines={2}>
                    {server.url}
                  </Text>
                </View>
              </Button>
            ))}
          </View>
        ) : null}
      </View>
    </AuthShell>
  );
}
