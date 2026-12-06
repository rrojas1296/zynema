import type { ComponentProps } from "react";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";

// Radix reserves the empty string for clearing a value; filters still need an explicit “all” item.
export const EMPTY_SELECT_VALUE = "__zynema_empty__";

type Props = Omit<ComponentProps<typeof Select>, "value" | "defaultValue" | "onValueChange"> &
  Pick<
    ComponentProps<typeof SelectTrigger>,
    | "id"
    | "className"
    | "aria-label"
    | "aria-labelledby"
    | "aria-describedby"
    | "aria-invalid"
    | "onBlur"
    | "ref"
  > & {
    value?: string | number;
    defaultValue?: string | number;
    onValueChange?: (value: string) => void;
    placeholder?: string;
  };

export function SelectField({
  children,
  id,
  className,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  onBlur,
  ref,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  ...props
}: Props) {
  const encode = (entry: string | number) => (entry === "" ? EMPTY_SELECT_VALUE : String(entry));
  return (
    <Select
      {...props}
      value={value === undefined ? undefined : encode(value)}
      defaultValue={defaultValue === undefined ? undefined : encode(defaultValue)}
      onValueChange={(next) => onValueChange?.(next === EMPTY_SELECT_VALUE ? "" : next)}
    >
      <SelectTrigger
        id={id}
        className={className}
        aria-label={label}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-invalid={invalid}
        onBlur={onBlur}
        ref={ref}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>{children}</SelectContent>
    </Select>
  );
}
