import { v4 } from "@/lib/installation-id";
import type { DeviceInput } from "@/features/auth/types/auth.types";

export function getDevice(): DeviceInput {
  const key = "zynema.installation.v1";
  let installationId: string;
  try {
    const stored = localStorage.getItem(key);
    installationId = stored && /^[a-f0-9-]{36}$/i.test(stored) ? stored : v4();
    localStorage.setItem(key, installationId);
  } catch {
    installationId = v4();
  }
  return { installationId, name: "Web", platform: "Browser", type: "WEB" };
}
