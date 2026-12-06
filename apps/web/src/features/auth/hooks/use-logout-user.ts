import { useMutation } from "@tanstack/react-query";
import { logoutUserService } from "@/features/auth/services/logout-user.service";

export function useLogoutUser() {
  return useMutation({ mutationFn: logoutUserService });
}
