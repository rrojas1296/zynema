import type { ComponentProps, ReactNode } from "react";
import { Slider as SliderPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

type Props = ComponentProps<typeof SliderPrimitive.Root> & {
  trackChildren?: ReactNode;
  valueText?: string;
};

export function Slider({
  className,
  value,
  defaultValue,
  trackChildren,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  valueText,
  ...props
}: Props) {
  const values = value ?? defaultValue ?? [props.min ?? 0];
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      value={value}
      defaultValue={defaultValue}
      className={cn(
        "relative flex h-8 w-full touch-none items-center select-none data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-border">
        {trackChildren}
        <SliderPrimitive.Range className="absolute h-full rounded-full bg-emphasis" />
      </SliderPrimitive.Track>
      {values.map((_, index) => (
        <SliderPrimitive.Thumb
          key={index}
          aria-label={label}
          aria-labelledby={labelledBy}
          aria-valuetext={valueText}
          className="block size-3 rounded-full border border-foreground bg-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none"
        />
      ))}
    </SliderPrimitive.Root>
  );
}
