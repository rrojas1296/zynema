import { useTranslation } from "react-i18next";
import { DatePicker } from "./date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const hours = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, "0"));
const minutes = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, "0"));
interface Props {
  id: string;
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
}

export function DateTimePicker({ id, value, onValueChange, disabled, required }: Props) {
  const { t } = useTranslation();
  const [date = "", time = "00:00"] = value.split("T");
  const [hour = "00", minute = "00"] = time.split(":");
  return (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
      <DatePicker
        id={id}
        value={date}
        required={required}
        disabled={disabled}
        onValueChange={(next) => onValueChange(next ? `${next}T${hour}:${minute}` : "")}
      />
      <div className="flex items-center gap-2">
        <Select
          value={hour}
          disabled={disabled || !date}
          onValueChange={(next) => onValueChange(`${date}T${next}:${minute}`)}
        >
          <SelectTrigger
            id={`${id}-hour`}
            className="w-full sm:w-20"
            aria-label={t("datePicker.hour")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {hours.map((item) => (
              <SelectItem key={item} value={item}>
                {item}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span aria-hidden="true" className="text-muted-foreground">
          :
        </span>
        <Select
          value={minute}
          disabled={disabled || !date}
          onValueChange={(next) => onValueChange(`${date}T${hour}:${next}`)}
        >
          <SelectTrigger
            id={`${id}-minute`}
            className="w-full sm:w-20"
            aria-label={t("datePicker.minute")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {minutes.map((item) => (
              <SelectItem key={item} value={item}>
                {item}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
