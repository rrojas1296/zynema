import { Redirect } from "expo-router";
import { useAuthStore } from "@/stores/auth-store";
import { useServerStore } from "@/stores/server-store";

export default function IndexRoute() {
  const { status, account, profileId } = useAuthStore();
  const server = useServerStore((state) => state.activeServer);
  if (status !== "authenticated")
    return <Redirect href={server ? "/(auth)/login" : "/(auth)/server"} />;
  if (account?.mustChangePassword) return <Redirect href="/change-password" />;
  return <Redirect href={profileId ? "/(tabs)/home" : "/profiles"} />;
}
