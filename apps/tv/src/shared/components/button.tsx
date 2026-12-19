import type { ComponentPropsWithRef } from "react";

type ButtonProps = ComponentPropsWithRef<"button"> & {
  variant?: "primary" | "secondary" | "quiet" | "back";
};

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      data-variant={variant}
      className={`inline-flex min-h-[2.6rem] cursor-pointer items-center justify-center gap-[.55rem] rounded-full border border-transparent px-[.95rem] py-2 text-[.83rem] font-semibold disabled:cursor-default disabled:opacity-45 aria-disabled:opacity-65 data-[variant=primary]:border-ui-input data-[variant=primary]:bg-ui-primary data-[variant=primary]:text-ui-ink data-[variant=primary]:hover:bg-ui-selected data-[variant=secondary]:border-ui-input data-[variant=secondary]:bg-ui-control data-[variant=secondary]:hover:bg-ui-selected data-[variant=secondary]:aria-pressed:border-ui-accent data-[variant=secondary]:aria-pressed:bg-ui-selected data-[variant=quiet]:justify-start data-[variant=quiet]:text-ui-muted data-[variant=quiet]:hover:bg-ui-selected data-[variant=quiet]:hover:text-ui-ink data-[variant=back]:absolute data-[variant=back]:top-2 data-[variant=back]:left-[clamp(1.25rem,4vw,3.7rem)] data-[variant=back]:z-20 data-[variant=back]:bg-black/85 data-[variant=back]:text-white ${className}`}
    />
  );
}
