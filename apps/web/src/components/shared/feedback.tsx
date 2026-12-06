import { isAxiosError } from "axios";
import { CircleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { HttpResponse } from "@/types/http.types";

export function Feedback({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const code = isAxiosError<HttpResponse<null>>(error)
    ? error.response?.data?.message
    : error instanceof Error
      ? error.message
      : undefined;
  return (
    <div
      role="alert"
      className="flex gap-2 rounded-md border border-destructive/35 bg-background p-3 text-left text-sm text-destructive"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {t([`errors.${code ?? "NETWORK"}`, "errors.GENERIC"])}
    </div>
  );
}
