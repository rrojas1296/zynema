import { api } from "@/lib/axios";

export async function logoutUserService(): Promise<void> {
  await api.post<void>("/auth/logout", null, { timeout: 3_000 });
}
