import { Stack } from "expo-router";
import { useAuthStore } from "@/stores/auth-store";
import { useTheme } from "@/hooks/use-theme";

export function RootNavigator() {
  const account = useAuthStore((state) => state.account);
  const status = useAuthStore((state) => state.status);
  const profileId = useAuthStore((state) => state.profileId);
  const { colors } = useTheme();
  const authenticated = status === "authenticated";
  const needsPassword = authenticated && Boolean(account?.mustChangePassword);
  const allowed = authenticated && !needsPassword;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        orientation: "portrait",
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Protected guard={!authenticated}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={needsPassword}>
        <Stack.Screen name="change-password" />
      </Stack.Protected>
      <Stack.Protected guard={allowed}>
        <Stack.Screen name="profiles" />
      </Stack.Protected>
      <Stack.Protected guard={allowed && Boolean(profileId)}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="movie/[id]" />
        <Stack.Screen name="show/[id]" />
        <Stack.Screen
          name="settings/index"
          options={{ headerShown: true, title: "", headerBackButtonDisplayMode: "minimal" }}
        />
        <Stack.Screen
          name="player/[id]"
          options={{
            orientation: "all",
            gestureEnabled: false,
            animation: "fade",
            presentation: "fullScreenModal",
          }}
        />
      </Stack.Protected>
    </Stack>
  );
}
