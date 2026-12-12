import { ActivityIndicator, View } from "react-native";
import { Text } from "@/components/ui/text";

export function PlayerFeedback({ title, loading = false }: { title: string; loading?: boolean }) {
  return (
    <View className="items-center justify-center gap-3 p-4" accessibilityLiveRegion="polite">
      {loading ? <ActivityIndicator color="#fafafa" size="large" /> : null}
      <Text className="text-center text-base text-[#fafafa]">{title}</Text>
    </View>
  );
}
