import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { changePasswordService } from "@/features/auth/services/change-password.service";
import { assertCurrentSession } from "@/features/auth/services/auth-transport";
import { sessionContext, updateAccount, useAuthStore } from "@/stores/auth-store";
import type { ChangePasswordInput } from "@/types/auth";

export function useChangePassword() {
  const revision = useAuthStore((state) => state.revision);
  return useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async (input: ChangePasswordInput) => {
      const context = sessionContext();
      if (context.revision !== revision) throw new axios.CanceledError("SESSION_CHANGED");
      const account = await changePasswordService(input);
      assertCurrentSession(context);
      updateAccount(account, context);
      return account;
    },
  });
}
