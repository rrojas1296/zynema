import type { ComponentProps } from "react";
import { Controller } from "react-hook-form";
import type { Control, FieldPath, FieldValues } from "react-hook-form";
import { SelectField } from "@/components/shared/select-field";

type Props<T extends FieldValues> = Omit<
  ComponentProps<typeof SelectField>,
  "name" | "value" | "defaultValue"
> & {
  control: Control<T>;
  name: FieldPath<T>;
};

export function ControlledSelect<T extends FieldValues>({
  control,
  name,
  onValueChange,
  ...props
}: Props<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <SelectField
          {...props}
          name={field.name}
          value={String(field.value ?? "")}
          ref={field.ref}
          onBlur={field.onBlur}
          aria-invalid={fieldState.invalid}
          disabled={props.disabled || field.disabled}
          onValueChange={(value) => {
            field.onChange(value);
            onValueChange?.(value);
          }}
        />
      )}
    />
  );
}
