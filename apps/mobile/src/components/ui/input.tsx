import { TextInput, type TextInputProps } from "react-native";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/use-theme";

export function Input({ className, ...props }: TextInputProps) {
  const { colors } = useTheme();
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      selectionColor={colors.primary}
      className={cn(
        "min-h-12 rounded-full border border-input bg-secondary px-4 py-3 text-base text-foreground",
        className,
      )}
      {...props}
    />
  );
}
