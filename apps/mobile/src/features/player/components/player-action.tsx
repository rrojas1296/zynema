import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

export function PlayerAction({
  label,
  children,
  onPress,
  disabled = false,
  selected = false,
}: {
  label: string;
  children?: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
}) {
  return (
    <Button
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      variant="ghost"
      disabled={disabled}
      onPress={onPress}
      className={cn(
        "min-h-12 min-w-12 rounded-lg bg-[#1c1c1c]/90 px-3 py-2",
        selected && "bg-primary",
        disabled && "opacity-40",
      )}
    >
      {children === undefined || typeof children === "string" || typeof children === "number" ? (
        <Text className="text-base text-white">{children ?? label}</Text>
      ) : (
        children
      )}
    </Button>
  );
}
