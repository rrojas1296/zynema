import { useMutation } from "@tanstack/react-query";
import { changePasswordService } from "@/features/auth/services/change-password.service";

export function useChangePassword() {
  return useMutation({ mutationFn: changePasswordService });
}
