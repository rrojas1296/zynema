import { useId, useRef } from "react";
import { Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function BrowseSearch({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="col-span-2 min-w-0 space-y-2 xl:flex-[2]">
      <label htmlFor={id} className="block text-xs font-medium text-muted-foreground">
        {t("common.search")}
      </label>
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground"
        />
        <Input
          id={id}
          ref={input}
          type="search"
          value={value}
          placeholder={t("browseUi.searchPlaceholder", { defaultValue: "Search titles" })}
          className="h-9 w-full pr-10 pl-9 [&::-webkit-search-cancel-button]:appearance-none"
          onChange={(event) => onChange(event.target.value)}
        />
        {value ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute top-0 right-0 size-9"
            aria-label={t("browseUi.clearSearch", { defaultValue: "Clear search" })}
            onClick={() => {
              onChange("");
              input.current?.focus();
            }}
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
