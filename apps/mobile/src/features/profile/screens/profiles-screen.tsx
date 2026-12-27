import { useState } from "react";
import { ScrollView, View } from "react-native";
import { ZynemaBrand } from "@/components/shared/zynema-brand";
import { useRouter } from "expo-router";
import { Check, Pencil, Plus } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import { Screen } from "@/components/shared/screen";
import { BackButton } from "@/components/shared/back-button";
import { Feedback } from "@/components/shared/feedback";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GradientPanel, SurfaceGradient } from "@/components/ui/gradient-surface";
import { ProfileAvatar } from "@/features/profile/components/profile-avatar";
import {
  useProfiles,
  useCreateProfile,
  useEditProfile,
  useDeleteProfile,
  type Profile,
} from "@/features/profile/hooks/use-profiles";
import {
  createProfileSchema,
  type CreateProfileInput,
} from "@/features/profile/services/profiles.service";
import { useSignOut } from "@/features/auth/hooks/use-sign-out";
import { authErrorMessage } from "@/features/auth/utils/auth-error";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";

export function ProfilesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const profiles = useProfiles();
  const create = useCreateProfile();
  const edit = useEditProfile();
  const remove = useDeleteProfile();
  const logout = useSignOut();
  const revision = useAuthStore((state) => state.revision);
  const profileId = useAuthStore((state) => state.profileId);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateProfileInput>({
    resolver: zodResolver(createProfileSchema),
    defaultValues: { name: "" },
  });
  const pending = create.isPending || edit.isPending || remove.isPending || logout.isPending;
  const select = (id: string) => {
    if (useAuthStore.getState().revision !== revision || useAuthStore.getState().transitioning)
      return;
    useAuthStore.getState().selectProfile(id);
    if (useAuthStore.getState().profileId === id) router.replace("/");
  };
  const currentSession = () =>
    useAuthStore.getState().revision === revision && !useAuthStore.getState().transitioning;
  const submit = handleSubmit((input) => {
    if (pending || !currentSession()) return;
    if (editing) {
      edit.mutate(
        { id: editing.id, input },
        {
          onSuccess: () => {
            if (currentSession()) closeForm();
          },
        },
      );
    } else {
      create.mutate(input, {
        onSuccess: (profile) => {
          reset();
          select(profile.id);
        },
      });
    }
  });
  const failure = create.error ?? edit.error ?? remove.error ?? logout.error;
  const closeForm = () => {
    reset();
    create.reset();
    edit.reset();
    remove.reset();
    setEditing(null);
    setConfirmDelete(false);
    setShowForm(false);
  };
  const openForm = (profile: Profile | null = null) => {
    closeForm();
    setEditing(profile);
    reset({ name: profile?.name ?? "" });
    setShowForm(true);
  };
  const deleteProfile = () => {
    if (!editing || pending || !currentSession()) return;
    remove.mutate(editing.id, {
      onSuccess: () => {
        if (currentSession()) closeForm();
      },
    });
  };
  return (
    <Screen>
      {profileId && !showForm ? (
        <View className="items-start px-4 pt-2">
          <BackButton />
        </View>
      ) : null}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="flex-grow justify-center px-5 pt-6"
        contentContainerStyle={{ paddingBottom: Math.max(32, bottom) }}
      >
        <View className="w-full max-w-2xl items-center gap-6 self-center">
          <View className="items-center gap-2">
            <ZynemaBrand width={172} className="mb-3" />
            <Text
              accessibilityRole="header"
              className="text-center text-3xl font-bold tracking-tight"
            >
              {t(showForm ? (editing ? "profiles.edit" : "profiles.create") : "profile.profiles")}
            </Text>
            {!showForm && profiles.isSuccess ? (
              <Text className="max-w-sm text-center text-sm leading-5 text-muted-foreground">
                {t(profiles.data.length ? "profiles.choose" : "profiles.first")}
              </Text>
            ) : null}
          </View>
          {showForm ? (
            <GradientPanel radius={16} className="w-full max-w-sm gap-4 p-4">
              {editing ? (
                <View className="items-center gap-2">
                  <ProfileAvatar
                    profileId={editing.id}
                    name={editing.name}
                    avatar={editing.avatar}
                    avatarGradient={editing.avatarGradient}
                    className="h-20 w-20"
                  />
                  <Text className="text-center font-semibold">{editing.name}</Text>
                </View>
              ) : null}
              {confirmDelete && editing ? (
                <View className="gap-4">
                  <Text accessibilityRole="header" className="text-lg font-semibold">
                    {t("profiles.deleteConfirmTitle", { name: editing.name })}
                  </Text>
                  <Text className="text-sm leading-5 text-muted-foreground">
                    {t("profiles.deleteConfirm")}
                  </Text>
                  <Button variant="destructive" disabled={pending} onPress={deleteProfile}>
                    <Text>{t(remove.isPending ? "common.loading" : "profiles.delete")}</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={pending}
                    onPress={() => {
                      remove.reset();
                      setConfirmDelete(false);
                    }}
                  >
                    <Text>{t("common.cancel")}</Text>
                  </Button>
                </View>
              ) : (
                <>
                  <View className="gap-2">
                    <Text className="text-sm font-medium">{t("profiles.name")}</Text>
                    <Controller
                      control={control}
                      name="name"
                      render={({ field }) => (
                        <Input
                          accessibilityLabel={t("profiles.name")}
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
                      <Text className="text-sm text-destructive" accessibilityRole="alert">
                        {t("profiles.nameLength")}
                      </Text>
                    ) : null}
                  </View>
                  <Button disabled={pending} onPress={() => void submit()}>
                    <Text className="text-center">
                      {t(
                        create.isPending || edit.isPending
                          ? "common.loading"
                          : editing
                            ? "common.save"
                            : "profiles.createAndSelect",
                      )}
                    </Text>
                  </Button>
                  <Button variant="ghost" disabled={pending} onPress={closeForm}>
                    <Text>{t("common.cancel")}</Text>
                  </Button>
                  {editing ? (
                    <Button
                      variant="ghost"
                      disabled={pending}
                      onPress={() => {
                        edit.reset();
                        setConfirmDelete(true);
                      }}
                    >
                      <Text className="text-destructive">{t("profiles.delete")}</Text>
                    </Button>
                  ) : null}
                </>
              )}
            </GradientPanel>
          ) : profiles.isPending ? (
            <Feedback title={t("common.loading")} loading />
          ) : profiles.isError ? (
            <Feedback
              title={t("common.error")}
              message={authErrorMessage(profiles.error)}
              onRetry={() => void profiles.refetch()}
            />
          ) : (
            <View className="w-full flex-row flex-wrap justify-center gap-x-8 gap-y-5">
              {profiles.data?.map((profile) => {
                const selected = profileId === profile.id;
                return (
                  <View key={profile.id} className="w-28 items-center gap-1">
                    <Button
                      variant="ghost"
                      className="w-28 flex-col justify-start gap-2 p-0"
                      disabled={pending}
                      accessibilityLabel={
                        selected ? `${profile.name}, ${t("profiles.active")}` : profile.name
                      }
                      accessibilityState={{ selected, disabled: pending }}
                      onPress={() => select(profile.id)}
                    >
                      <View
                        className={cn(
                          "relative aspect-square w-full rounded-[20px] border-2 p-0.5 size-28",
                          selected ? "border-emphasis" : "border-transparent",
                        )}
                      >
                        <ProfileAvatar
                          profileId={profile.id}
                          name={profile.name}
                          avatar={profile.avatar}
                          avatarGradient={profile.avatarGradient}
                          className="h-full w-full"
                        />
                        {selected ? (
                          <View
                            aria-hidden
                            className="absolute bottom-1.5 right-1.5 rounded-full border-2 border-background bg-primary p-1"
                          >
                            <SurfaceGradient selected radius={9999} />
                            <Check size={14} color="#fff" aria-hidden />
                          </View>
                        ) : null}
                      </View>
                      <Text numberOfLines={2} className="w-full text-center text-sm font-medium">
                        {profile.name}
                      </Text>
                    </Button>
                    <Button
                      variant="ghost"
                      className="w-full px-1"
                      disabled={pending}
                      accessibilityLabel={t("profiles.editNamed", { name: profile.name })}
                      onPress={() => openForm(profile)}
                    >
                      <Pencil size={14} color={colors.muted} aria-hidden />
                      <Text className="text-sm text-muted-foreground">{t("profiles.edit")}</Text>
                    </Button>
                  </View>
                );
              })}
              <Button
                variant="ghost"
                className="w-28 flex-col justify-start gap-2 p-0"
                disabled={pending}
                accessibilityLabel={t("profiles.add")}
                onPress={() => openForm()}
              >
                <GradientPanel
                  radius={16}
                  className="aspect-square size-28 items-center justify-center border-dashed border-input"
                >
                  <Plus size={32} color={colors.muted} aria-hidden />
                </GradientPanel>
                <Text className="text-center text-sm font-medium text-muted-foreground">
                  {t("profiles.add")}
                </Text>
              </Button>
            </View>
          )}
          {failure ? (
            <Text className="text-center text-destructive" accessibilityRole="alert">
              {authErrorMessage(failure)}
            </Text>
          ) : null}
          {!showForm ? (
            <Button variant="ghost" disabled={pending} onPress={() => logout.mutate()}>
              <Text className="text-sm text-muted-foreground">{t("profile.logout")}</Text>
            </Button>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}
