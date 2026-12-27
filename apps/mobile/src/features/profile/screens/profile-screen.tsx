import { useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import Constants from "expo-constants";
import { router } from "expo-router";
import { useBottomTabBarHeight } from "expo-router/tabs";
import { CalendarDays, LogOut, Server, Settings, Users } from "lucide-react-native";
import { useSubscription } from "@/features/billing/hooks";
import { useTranslation } from "react-i18next";
import { Screen } from "@/components/shared/screen";
import { Text } from "@/components/ui/text";
import { GradientPanel } from "@/components/ui/gradient-surface";
import { Feedback } from "@/components/shared/feedback";
import { ProfileAction } from "@/features/profile/components/profile-action";
import { ProfileAvatar } from "@/features/profile/components/profile-avatar";
import { useProfiles } from "@/features/profile/hooks/use-profiles";
import { useAuthStore } from "@/stores/auth-store";
import { useServerStore } from "@/stores/server-store";
import { disconnectServer, signOut } from "@/lib/session";
import { errorMessage } from "@/lib/utils";

export function ProfileScreen() {
  const tabBarHeight = useBottomTabBarHeight();
  const { t } = useTranslation();
  const account = useAuthStore((state) => state.account);
  const profileId = useAuthStore((state) => state.profileId);
  const server = useServerStore((state) => state.activeServer);
  const profiles = useProfiles();
  const subscription = useSubscription();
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
      <ScrollView
        contentContainerClassName="px-6 pt-8"
        contentContainerStyle={{ paddingBottom: tabBarHeight + 24 }}
      >
        <Text accessibilityRole="header" className="mb-8 text-3xl font-bold">
          {t("profile.title")}
        </Text>
        <GradientPanel className="mb-6 items-center gap-3 px-4 py-6">
          <ProfileAvatar
            profileId={profileId ?? account?.id ?? "zynema"}
            name={profile?.name ?? account?.name ?? "Zynema"}
            avatar={profile?.avatar}
            avatarGradient={profile?.avatarGradient}
            className="h-24 w-24"
          />
          <Text className="text-2xl font-bold">{profile?.name ?? account?.name}</Text>
          <Text className="text-muted-foreground">{account?.email}</Text>
        </GradientPanel>
        <GradientPanel className="mb-6 gap-2 p-5">
          <Text className="text-sm text-muted-foreground">{t("profile.server")}</Text>
          <Text className="text-lg font-semibold">{server?.name}</Text>
          <Text selectable className="text-sm text-muted-foreground">
            {server?.url}
          </Text>
        </GradientPanel>
        {busy ? (
          <Feedback loading title={t("common.loading")} />
        ) : (
          <View className="divide-y divide-border">
            <ProfileAction
              icon={CalendarDays}
              label={
                subscription.data?.status === "unlimited"
                  ? "Suscripción · sin vencimiento"
                  : `Suscripción · ${subscription.data?.daysRemaining ?? 0} días restantes`
              }
              onPress={() => router.push("/subscription")}
            />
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
