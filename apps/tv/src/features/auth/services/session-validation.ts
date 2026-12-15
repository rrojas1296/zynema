import { ApiError } from "@/shared/http/api-error";
import type { Session } from "../types/session";

export function validateSession(value: Session) {
  if (
    !value?.account?.id ||
    typeof value.accessToken !== "string" ||
    !value.accessToken ||
    typeof value.refreshToken !== "string" ||
    !value.refreshToken ||
    value.refreshToken.length > 120
  )
    throw new ApiError(0, "INCOMPATIBLE_SERVER");
  return value;
}

export function isRejectedSession(error: unknown) {
  return error instanceof ApiError && [401, 403].includes(error.status);
}
