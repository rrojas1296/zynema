import { useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { Image } from "expo-image";
import Constants from "expo-constants";
import { router } from "expo-router";
import { LogOut, Server, Settings, Users } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Screen } from "@/components/shared/screen";
import { Text } from "@/components/ui/text";
import { Feedback } from "@/components/shared/feedback";
import { ProfileAction } from "@/features/profile/components/profile-action";
import { useProfiles } from "@/features/profile/hooks/use-profiles";
import { useAuthStore } from "@/stores/auth-store";
import { useServerStore } from "@/stores/server-store";
import { disconnectServer, signOut } from "@/lib/session";
import { errorMessage } from "@/lib/utils";

export function ProfileScreen() {
  const { t } = useTranslation();
  const account = useAuthStore((state) => state.account);
  const profileId = useAuthStore((state) => state.profileId);
  const server = useServerStore((state) => state.activeServer);
  const profiles = useProfiles();
  const profile = profiles.data?.find((item) => item.id === profileId);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const confirm = (kind: "logout" | "switchServer") =>
    Alert.alert(
      t(`profile.${kind}`),
      t(kind === "logout" ? "profile.logoutConfirm" : "profile.switchConfirm"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t(`profile.${kind}`),
          style: "destructive",
          onPress: () => {
            setBusy(true);
            void (kind === "logout" ? signOut() : disconnectServer())
              .catch(setError)
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  return (
    <Screen>
      <ScrollView contentContainerClassName="px-6 pb-12 pt-8">
        <Text accessibilityRole="header" className="mb-8 text-3xl font-bold">
          {t("profile.title")}
        </Text>
        <View className="mb-10 items-center gap-3">
          {profile?.avatar ? (
            <Image
              source={{ uri: profile.avatar }}
              accessibilityLabel={profile.name}
              className="h-24 w-24 rounded-2xl"
              contentFit="cover"
              cachePolicy="memory-disk"
            />
          ) : (
            <View className="h-24 w-24 items-center justify-center rounded-2xl bg-primary">
              <Text className="text-4xl font-bold text-white">
                {(profile?.name ?? account?.name ?? "Z").slice(0, 1).toUpperCase()}
              </Text>
            </View>
          )}
          <Text className="text-2xl font-bold">{profile?.name ?? account?.name}</Text>
          <Text className="text-muted-foreground">{account?.email}</Text>
        </View>
        <View className="mb-6 gap-2 rounded-xl bg-secondary p-5">
          <Text className="text-sm text-muted-foreground">{t("profile.server")}</Text>
          <Text className="text-lg font-semibold">{server?.name}</Text>
          <Text selectable className="text-sm text-muted-foreground">
            {server?.url}
          </Text>
        </View>
        {busy ? (
          <Feedback loading title={t("common.loading")} />
        ) : (
          <View className="divide-y divide-border">
            <ProfileAction
              icon={Users}
              label={t("profile.select")}
              onPress={() => router.push("/profiles")}
            />
            <ProfileAction
              icon={Settings}
              label={t("profile.settings")}
              onPress={() => router.push("/settings")}
            />
            <ProfileAction
              icon={Server}
              label={t("profile.switchServer")}
              onPress={() => confirm("switchServer")}
            />
            <ProfileAction
              icon={LogOut}
              destructive
              label={t("profile.logout")}
              onPress={() => confirm("logout")}
            />
          </View>
        )}
        {error ? (
          <Text accessibilityRole="alert" className="mt-4 text-destructive">
            {errorMessage(error)}
          </Text>
        ) : null}
        <View className="mt-12 gap-2">
          <Text className="font-semibold">{t("profile.about")}</Text>
          <Text className="text-sm text-muted-foreground">
            {t("profile.version", { version: Constants.expoConfig?.version ?? "1.0.0" })}
          </Text>
          <Text className="text-sm leading-6 text-muted-foreground">{t("profile.privacy")}</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}
