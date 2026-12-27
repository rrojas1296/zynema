import { useMutation } from "@tanstack/react-query";
import { loginService } from "@/features/auth/services/login.service";
import { assertCurrentSession } from "@/features/auth/services/auth-transport";
import axios from "axios";
import { commitSession, resetAuth, sessionContext, useAuthStore } from "@/stores/auth-store";
import { useServerStore } from "@/stores/server-store";
import type { LoginInput, RegisterInput } from "@/types/auth";

export function useLogin(register = false) {
  const server = useServerStore((state) => state.activeServer);
  const revision = useAuthStore((state) => state.revision);
  return useMutation({
    retry: false,
    scope: { id: "mobile-login" },
    mutationFn: async (input: LoginInput | RegisterInput) => {
      const previous = sessionContext();
      if (
        previous.revision !== revision ||
        previous.server.id !== server?.id ||
        previous.server.url !== server?.url
      )
        throw new axios.CanceledError("SESSION_CHANGED");
      // A credential login starts a new account boundary, unlike token rotation. This also
      // invalidates queued attempts that were submitted for a previous session generation.
      resetAuth();
      const context = sessionContext();
      const session = await loginService(input, context, register);
      await commitSession(session, context);
      assertCurrentSession(context);
      // Never retain tokens or passwords as mutation results.
      return session.account;
    },
    gcTime: 0,
  });
}
