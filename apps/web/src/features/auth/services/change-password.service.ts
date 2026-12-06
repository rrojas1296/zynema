import { api } from "@/lib/axios";
import type { Account, ChangePasswordRequest } from "@/features/auth/types/auth.types";
import type { HttpResponse } from "@/types/http.types";

export async function changePasswordService(payload: ChangePasswordRequest) {
  const { data } = await api.post<HttpResponse<Account>>("/auth/change-password", payload);
  return data;
}
