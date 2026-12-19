import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

export function PlayerAction({
  label,
  children,
  onPress,
  disabled = false,
}: {
  label: string;
  children?: ReactNode;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      variant="ghost"
      disabled={disabled}
      onPress={onPress}
      className={cn("min-h-12 min-w-12 px-3 py-2", disabled && "opacity-40")}
    >
      {children === undefined || typeof children === "string" || typeof children === "number" ? (
        <Text className="text-base text-white">{children ?? label}</Text>
      ) : (
        children
      )}
    </Button>
  );
}
