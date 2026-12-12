import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import { Screen } from "@/components/shared/screen";
import { Feedback } from "@/components/shared/feedback";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useProfiles, useCreateProfile } from "@/features/profile/hooks/use-profiles";
import {
  createProfileSchema,
  type CreateProfileInput,
} from "@/features/profile/services/profiles.service";
import { useSignOut } from "@/features/auth/hooks/use-sign-out";
import { authErrorMessage } from "@/features/auth/utils/auth-error";
import { useAuthStore } from "@/stores/auth-store";

export function ProfilesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const profiles = useProfiles();
  const create = useCreateProfile();
  const logout = useSignOut();
  const revision = useAuthStore((state) => state.revision);
  const profileId = useAuthStore((state) => state.profileId);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateProfileInput>({
    resolver: zodResolver(createProfileSchema),
    defaultValues: { name: "" },
  });
  const pending = create.isPending || logout.isPending;
  const select = (id: string) => {
    if (useAuthStore.getState().revision !== revision || useAuthStore.getState().transitioning)
      return;
    useAuthStore.getState().selectProfile(id);
    if (useAuthStore.getState().profileId === id) router.replace("/");
  };
  const submit = handleSubmit((input) =>
    create.mutate(input, {
      onSuccess: (profile) => {
        reset();
        select(profile.id);
      },
    }),
  );
  const failure = create.error ?? logout.error;
  return (
    <Screen>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="flex-grow p-6"
      >
        <View className="w-full max-w-lg self-center gap-6 py-8">
          <Text className="text-sm font-bold uppercase tracking-widest text-primary">Zynema</Text>
          <Text className="text-3xl font-bold">{t("profile.profiles")}</Text>
          {profiles.isPending ? (
            <Feedback title={t("common.loading")} loading />
          ) : profiles.isError ? (
            <Feedback
              title={t("common.error")}
              message={authErrorMessage(profiles.error)}
              onRetry={() => {
                void profiles.refetch();
              }}
            />
          ) : (
            <>
              {profiles.data?.length ? (
                <View className="gap-3">
                  {profiles.data.map((profile) => (
                    <Button
                      key={profile.id}
                      variant={profileId === profile.id ? "default" : "secondary"}
                      disabled={pending}
                      onPress={() => select(profile.id)}
                      accessibilityLabel={`${t("profile.noProfile")}: ${profile.name}`}
                    >
                      <Text className="text-lg">{profile.name}</Text>
                    </Button>
                  ))}
                </View>
              ) : (
                <Text className="text-muted-foreground">
                  {t("profiles.first", {
                    defaultValue:
                      "Crea tu primer perfil para explorar el catálogo y empezar a ver.",
                  })}
                </Text>
              )}
              <View className="gap-3 rounded-2xl border border-border bg-card p-5">
                <Text className="text-lg font-semibold">
                  {t("profiles.create", { defaultValue: "Crear perfil" })}
                </Text>
                <Controller
                  control={control}
                  name="name"
                  render={({ field }) => (
                    <Input
                      accessibilityLabel={t("profiles.name", { defaultValue: "Nombre del perfil" })}
                      placeholder={t("profiles.name", { defaultValue: "Nombre del perfil" })}
                      value={field.value}
                      onChangeText={field.onChange}
                      onBlur={field.onBlur}
                      autoCapitalize="words"
                      autoComplete="off"
                      maxLength={50}
                      editable={!pending}
                      returnKeyType="go"
                      onSubmitEditing={() => {
                        if (!pending) void submit();
                      }}
                    />
                  )}
                />
                {errors.name ? (
                  <Text className="text-destructive" accessibilityRole="alert">
                    {t("profiles.nameLength", {
                      defaultValue: "El nombre debe tener entre 1 y 50 caracteres.",
                    })}
                  </Text>
                ) : null}
                <Button disabled={pending} onPress={() => void submit()}>
                  <Text>
                    {create.isPending
                      ? t("common.loading")
                      : t("profiles.createAndSelect", { defaultValue: "Crear y usar perfil" })}
                  </Text>
                </Button>
              </View>
            </>
          )}
          {failure ? (
            <Text className="text-destructive" accessibilityRole="alert">
              {authErrorMessage(failure)}
            </Text>
          ) : null}
          <Button variant="ghost" disabled={pending} onPress={() => logout.mutate()}>
            <Text>{t("profile.logout")}</Text>
          </Button>
        </View>
      </ScrollView>
    </Screen>
  );
}
