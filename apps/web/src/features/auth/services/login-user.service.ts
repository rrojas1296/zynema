import { api } from "@/lib/axios";
import type { HttpResponse } from "@/types/http.types";
import type { LoginUserRequest, Session } from "@/features/auth/types/auth.types";

export async function loginUserService(payload: LoginUserRequest) {
  const { data } = await api.post<HttpResponse<Session>>("/auth/login", payload);
  return data;
}
