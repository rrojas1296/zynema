import type { Account } from "@/features/auth/types/auth.types";

export function accountLanding(account: Account) {
  if (account.mustChangePassword) return "/auth/change-password";
  if (account.activationPending) return "/subscription";
  return account.role === "USER" ? "/profiles" : "/admin";
}
