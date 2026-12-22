import { useId } from "react";

export function SettingsChoice<T extends string>({
  label,
  focusKey,
  value,
  options,
  display,
  onChange,
}: {
  label: string;
  focusKey: string;
  value: T;
  options: readonly T[];
  display: (value: T) => string;
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset
      className="grid min-w-0 items-center gap-3 @min-[42rem]/preferences:grid-cols-[minmax(10rem,1fr)_minmax(0,2.6fr)] @min-[42rem]/preferences:gap-x-6"
      aria-labelledby={`${name}-label`}
    >
      <p id={`${name}-label`} className="min-w-0 text-sm font-semibold">
        {label}
      </p>
      <div className="flex min-w-0 flex-wrap gap-3">
        {options.map((option) => (
          <label
            key={option}
            data-selected={value === option}
            className="relative grid min-h-12 min-w-0 flex-[1_1_min(100%,6.5rem)] cursor-pointer place-items-center rounded-brand border border-ui-line tv-surface-panel px-3 py-2.5 text-center text-sm font-semibold wrap-anywhere hover:border-ui-accent data-[selected=true]:border-ui-accent data-[selected=true]:tv-surface-selected focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-focus"
          >
            <input
              type="radio"
              className="absolute inset-0 size-full cursor-pointer opacity-0"
              data-focus={`${focusKey}:${option}`}
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {display(option)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
