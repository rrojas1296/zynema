import { useMutation } from "@tanstack/react-query";
import { completeSetupService } from "@/features/setup/services/setup-services";

export function useCompleteSetup() {
  return useMutation({
    mutationFn: (execute: () => ReturnType<typeof completeSetupService>) => execute(),
    gcTime: 0,
  });
}
