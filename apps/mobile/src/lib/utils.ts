import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import axios from "axios";
import i18n from "@/i18n";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) return i18n.t("common.networkError");
    const body: unknown = error.response.data;
    if (
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
    ) {
      const key = `errors.${body.message}`;
      if (i18n.exists(key)) return i18n.t(key);
    }
    if (error.response.status === 401) return i18n.t("common.sessionExpired");
    if (error.response.status === 429) return i18n.t("common.rateLimited");
    return i18n.t("common.requestError");
  }
  if (error instanceof Error) {
    const key = `errors.${error.message}`;
    if (i18n.exists(key)) return i18n.t(key);
  }
  return i18n.t("common.requestError");
}
