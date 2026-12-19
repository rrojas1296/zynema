import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchDeviceService,
  fetchPreferencesService,
  fetchSessionsService,
  revokeDeviceService,
  revokeSessionService,
  updatePreferencesService,
} from "@/features/account/services/account-services";

const preferencesKey = ["account", "preferences"] as const;
const devicesKey = ["account", "devices"] as const;
const sessionsKey = ["account", "sessions"] as const;

export function useFetchPreferences(enabled = true) {
  return useQuery({
    queryKey: preferencesKey,
    enabled,
    queryFn: ({ signal }) => fetchPreferencesService(signal),
  });
}
export function useUpdatePreferences() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: updatePreferencesService,
    onSuccess: async (data) => {
      await client.cancelQueries({ queryKey: preferencesKey, exact: true });
      client.setQueryData(preferencesKey, data);
    },
  });
}
export function useFetchDevices(q: string, page: number, admin = false) {
  return useQuery({
    queryKey: [...devicesKey, admin, q, page],
    queryFn: ({ signal }) => fetchDeviceService({ q, page }, signal, admin),
  });
}
export function useFetchSessions(deviceId: string, page: number) {
  return useQuery({
    queryKey: [...sessionsKey, deviceId, page],
    queryFn: ({ signal }) => fetchSessionsService(deviceId, page, signal),
  });
}
export function useRevokeDevice(admin = false) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => revokeDeviceService(id, admin),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: devicesKey }),
        client.invalidateQueries({ queryKey: sessionsKey }),
      ]);
    },
  });
}
export function useRevokeSession() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: revokeSessionService,
    onSuccess: () => client.invalidateQueries({ queryKey: sessionsKey }),
  });
}
