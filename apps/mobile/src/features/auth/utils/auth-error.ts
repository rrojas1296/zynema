import axios from "axios";
import i18n from "@/i18n";
import { errorMessage } from "@/lib/utils";

export function authErrorMessage(error: unknown): string {
  let code = error instanceof Error ? error.message : "";
  if (axios.isAxiosError(error)) {
    const body: unknown = error.response?.data;
    if (
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
    )
      code = body.message;
  }
  const key = `authErrors.${code}`;
  return i18n.exists(key) ? i18n.t(key) : errorMessage(error);
}
