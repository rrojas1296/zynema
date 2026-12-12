import { useMutation } from "@tanstack/react-query";
import { disconnectServer, signOut } from "@/lib/session";

export function useSignOut() {
  return useMutation({ mutationFn: signOut, retry: false, gcTime: 0 });
}
export function useDisconnectServer() {
  return useMutation({ mutationFn: disconnectServer, retry: false, gcTime: 0 });
}
