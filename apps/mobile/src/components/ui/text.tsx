// Adapted from React Native Reusables (MIT). See THIRD_PARTY_NOTICES.md.
import { createContext, useContext, type ComponentProps } from "react";
import { Text as NativeText } from "react-native";
import { Slot } from "@rn-primitives/slot";
import { cn } from "@/lib/utils";

export const TextClassContext = createContext<string | undefined>(undefined);

export function Text({
  className,
  asChild = false,
  ...props
}: ComponentProps<typeof NativeText> & { asChild?: boolean }) {
  const textClass = useContext(TextClassContext);
  const Component = asChild ? Slot : NativeText;
  return <Component className={cn("text-base text-foreground", textClass, className)} {...props} />;
}
