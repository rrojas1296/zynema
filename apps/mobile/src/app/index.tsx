import { Redirect } from "expo-router";
import { useAuthStore } from "@/stores/auth-store";
import { useServerStore } from "@/stores/server-store";
import { useSubscription } from "@/features/billing/hooks";
import { subscriptionIsCurrent } from "@/features/billing/access";

export default function IndexRoute() {
  const { status, account, profileId } = useAuthStore();
  const server = useServerStore((state) => state.activeServer);
  const subscription = useSubscription();
  if (status !== "authenticated")
    return <Redirect href={server ? "/(auth)/login" : "/(auth)/server"} />;
  if (account?.mustChangePassword) return <Redirect href="/change-password" />;
  if (
    !subscription.isSuccess ||
    !subscriptionIsCurrent(subscription.data, subscription.dataUpdatedAt)
  )
    return <Redirect href="/activation" />;
  return <Redirect href={profileId ? "/(tabs)/home" : "/profiles"} />;
}
