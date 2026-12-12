import { api } from "@/lib/api";
import { accountSchema, type ChangePasswordInput } from "@/types/auth";
import type { HttpResponse } from "@/types/http";

export async function changePasswordService(input: ChangePasswordInput) {
  const { data } = await api.post<HttpResponse<unknown>>("/auth/change-password", input);
  return accountSchema.parse(data.data);
}
