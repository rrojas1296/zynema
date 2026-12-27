import { Stack } from "expo-router";
import { useAuthStore } from "@/stores/auth-store";
import { useServerStore } from "@/stores/server-store";
import { useTheme } from "@/hooks/use-theme";
import { useSubscription } from "@/features/billing/hooks";
import { subscriptionIsCurrent } from "@/features/billing/access";

export function RootNavigator() {
  const account = useAuthStore((state) => state.account);
  const status = useAuthStore((state) => state.status);
  const profileId = useAuthStore((state) => state.profileId);
  const hasServer = useServerStore((state) => state.activeServer !== null);
  const { colors } = useTheme();
  const authenticated = status === "authenticated";
  const needsPassword = authenticated && Boolean(account?.mustChangePassword);
  const subscription = useSubscription();
  const allowed =
    authenticated &&
    !needsPassword &&
    subscription.isSuccess &&
    subscriptionIsCurrent(subscription.data, subscription.dataUpdatedAt);
  // Send session transitions straight to a visible screen, not through the bootstrap redirect.
  const signedOutRoute = hasServer ? "(auth)/login" : "(auth)/server";
  const signedInRoute = needsPassword ? "change-password" : allowed ? "profiles" : "activation";
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        orientation: "portrait",
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Protected
        guard={!authenticated && hasServer}
        redirectTo={authenticated ? signedInRoute : "(auth)/server"}
      >
        <Stack.Screen name="(auth)/login" />
        <Stack.Screen name="(auth)/register" />
      </Stack.Protected>
      <Stack.Protected
        guard={!authenticated && !hasServer}
        redirectTo={authenticated ? signedInRoute : "(auth)/login"}
      >
        <Stack.Screen name="(auth)/server" />
      </Stack.Protected>
      <Stack.Protected
        guard={needsPassword}
        redirectTo={authenticated ? signedInRoute : signedOutRoute}
      >
        <Stack.Screen name="change-password" />
      </Stack.Protected>
      <Stack.Protected
        guard={authenticated && !needsPassword && !allowed}
        redirectTo={authenticated ? signedInRoute : signedOutRoute}
      >
        <Stack.Screen name="activation" />
      </Stack.Protected>
      <Stack.Protected guard={allowed} redirectTo={authenticated ? signedInRoute : signedOutRoute}>
        <Stack.Screen name="profiles" />
        <Stack.Screen name="subscription" />
      </Stack.Protected>
      <Stack.Protected
        guard={allowed && Boolean(profileId)}
        redirectTo={authenticated ? signedInRoute : signedOutRoute}
      >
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
            orientation: "landscape",
            statusBarHidden: true,
            navigationBarHidden: true,
            contentStyle: { backgroundColor: "#000" },
            gestureEnabled: false,
            animation: "fade",
            presentation: "fullScreenModal",
          }}
        />
      </Stack.Protected>
    </Stack>
  );
}
