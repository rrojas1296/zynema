// Adapted from React Native Reusables (MIT). See THIRD_PARTY_NOTICES.md.
import type { ComponentProps } from "react";
import { Pressable } from "react-native";
import { cva, type VariantProps } from "class-variance-authority";
import { TextClassContext } from "@/components/ui/text";
import { SurfaceGradient } from "@/components/ui/gradient-surface";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "flex-row items-center justify-center gap-2 rounded-full active:opacity-75",
  {
    variants: {
      variant: {
        default: "border border-input bg-primary",
        secondary: "bg-secondary",
        outline: "border border-border bg-background",
        ghost: "bg-transparent",
        destructive: "bg-destructive",
      },
      size: { default: "min-h-12 px-5 py-3", sm: "min-h-11 px-3 py-2", icon: "h-12 w-12" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

type ButtonProps = ComponentProps<typeof Pressable> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant = "default", size, children, ...props }: ButtonProps) {
  return (
    <TextClassContext.Provider
      value={cn(
        "font-semibold",
        variant === "default"
          ? "text-primary-foreground"
          : variant === "destructive"
            ? "text-background"
            : "text-foreground",
      )}
    >
      <Pressable
        accessibilityRole="button"
        className={cn(buttonVariants({ variant, size }), props.disabled && "opacity-50", className)}
        {...props}
      >
        {(state) => (
          <>
            {variant === "default" || variant === "secondary" ? (
              <SurfaceGradient selected={variant === "default"} radius={9999} />
            ) : null}
            {typeof children === "function" ? children(state) : children}
          </>
        )}
      </Pressable>
    </TextClassContext.Provider>
  );
}
