import { ChevronRight, type LucideIcon } from "lucide-react-native";
import { View } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useTheme } from "@/hooks/use-theme";

export function ProfileAction({
  icon: Icon,
  label,
  onPress,
  destructive = false,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  destructive?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Button variant="ghost" className="justify-start px-0 py-4" onPress={onPress}>
      <View className="p-2">
        <Icon color={destructive ? colors.destructive : colors.foreground} size={20} aria-hidden />
      </View>
      <Text className={destructive ? "flex-1 text-destructive" : "flex-1"}>{label}</Text>
      <View>
        <ChevronRight size={18} color={colors.muted} aria-hidden />
      </View>
    </Button>
  );
}
