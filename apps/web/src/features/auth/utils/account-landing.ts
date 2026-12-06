import type { Account } from "@/features/auth/types/auth.types";

export function accountLanding(account: Account) {
  if (account.mustChangePassword) return "/auth/change-password";
  return account.role === "USER" ? "/profiles" : "/admin";
}
