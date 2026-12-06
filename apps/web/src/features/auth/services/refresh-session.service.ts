import axios from "axios";
import type { Session } from "@/features/auth/types/auth.types";
import type { HttpResponse } from "@/types/http.types";

export async function refreshSessionService(url: string, refreshToken: string) {
  const { data } = await axios.post<HttpResponse<Session>>(
    `${url}/api/auth/refresh`,
    { refreshToken },
    { timeout: 8_000 },
  );
  return data;
}
