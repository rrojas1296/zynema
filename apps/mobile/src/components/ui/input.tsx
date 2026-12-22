import { TextInput, View, type TextInputProps } from "react-native";
import { SurfaceGradient } from "@/components/ui/gradient-surface";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/use-theme";

export function Input({ className, ...props }: TextInputProps) {
  const { colors } = useTheme();
  return (
    <View className="relative">
      <SurfaceGradient radius={9999} />
      <TextInput
        placeholderTextColor={colors.muted}
        selectionColor={colors.emphasis}
        className={cn(
          "min-h-12 rounded-full border border-input bg-transparent px-4 py-3 text-base text-foreground",
          className,
        )}
        {...props}
      />
    </View>
  );
}
