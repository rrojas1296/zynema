import { useMutation } from "@tanstack/react-query";
import { loginUserService } from "@/features/auth/services/login-user.service";

export function useLoginUser() {
  return useMutation({ mutationFn: loginUserService });
}
