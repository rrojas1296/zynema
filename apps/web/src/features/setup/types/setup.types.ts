import type { DeviceInput } from "@/features/auth/types/auth.types";
import type { StorageInput } from "@/features/storage/types/storage.types";

export interface SetupRequest {
  server: { name: string; description?: string; logo?: string };
  admin: { name: string; email: string; password: string; confirmation: string };
  storage: StorageInput;
  device: DeviceInput;
}
