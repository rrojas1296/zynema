import type { ComponentProps } from "react";
import { Controller } from "react-hook-form";
import type { Control, FieldPath, FieldValues } from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";

type Props<T extends FieldValues> = Omit<
  ComponentProps<typeof Checkbox>,
  "name" | "checked" | "defaultChecked" | "onCheckedChange"
> & { control: Control<T>; name: FieldPath<T> };

export function ControlledCheckbox<T extends FieldValues>({ control, name, ...props }: Props<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Checkbox
          {...props}
          name={field.name}
          ref={field.ref}
          onBlur={field.onBlur}
          checked={Boolean(field.value)}
          onCheckedChange={(checked) => field.onChange(checked === true)}
          aria-invalid={fieldState.invalid}
          disabled={props.disabled || field.disabled}
        />
      )}
    />
  );
}
