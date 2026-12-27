import { useState, type ComponentProps } from "react";
import { CalendarDays } from "lucide-react";
import { useTranslation } from "react-i18next";
import { enUS, es, pt } from "react-day-picker/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { calendarDate, calendarDateValue } from "./date-picker-utils";
import { cn } from "@/lib/utils";

type Props = Omit<ComponentProps<"button">, "value" | "onChange" | "children"> & {
  value: string;
  onValueChange: (value: string) => void;
  required?: boolean;
};

export function DatePicker({
  value,
  onValueChange,
  disabled,
  required,
  name,
  className,
  ...props
}: Props) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [year] = useState(() => new Date().getFullYear());
  const selected = calendarDate(value);
  const language = i18n.language.split("-")[0];
  return (
    <>
      {name ? <input type="hidden" name={name} value={value} disabled={disabled} /> : null}
      <Popover open={open && !disabled} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            {...props}
            type="button"
            variant="outline"
            role="combobox"
            aria-required={required}
            disabled={disabled}
            className={cn(
              "w-full min-w-0 justify-between font-normal aria-invalid:border-destructive aria-invalid:ring-destructive",
              !selected && "text-muted-foreground",
              className,
            )}
          >
            <span className="truncate">
              {selected
                ? selected.toLocaleDateString(i18n.language, { dateStyle: "medium" })
                : t("datePicker.chooseDate")}
            </span>
            <CalendarDays aria-hidden="true" className="size-4 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0" aria-label={t("datePicker.calendar")}>
          <Calendar
            mode="single"
            required
            selected={selected}
            defaultMonth={selected}
            captionLayout="dropdown"
            startMonth={new Date(Math.min(1900, selected?.getFullYear() ?? year), 0)}
            endMonth={new Date(Math.max(year + 100, selected?.getFullYear() ?? year), 11)}
            locale={language === "es" ? es : language === "pt" ? pt : enUS}
            labels={{
              labelNext: () => t("datePicker.nextMonth"),
              labelPrevious: () => t("datePicker.previousMonth"),
              labelMonthDropdown: () => t("datePicker.month"),
              labelYearDropdown: () => t("datePicker.year"),
            }}
            autoFocus
            onSelect={(date) => {
              onValueChange(calendarDateValue(date));
              setOpen(false);
            }}
          />
          <div className="flex items-center justify-between gap-3 border-t border-border p-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onValueChange(calendarDateValue(new Date()));
                setOpen(false);
              }}
            >
              {t("datePicker.today")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!value}
              onClick={() => {
                onValueChange("");
                setOpen(false);
              }}
            >
              {t("datePicker.clear")}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}
