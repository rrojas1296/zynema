import { readStorage, writeStorage } from "@/shared/storage/web-storage";

const installationKey = "zynema.tv.installation.v1";
let deviceId = readStorage(installationKey);
export function installationId() {
  if (deviceId && /^[0-9a-f-]{36}$/i.test(deviceId)) return deviceId;
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 15) | 64;
  bytes[8] = (bytes[8]! & 63) | 128;
  const h = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  deviceId = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  writeStorage(installationKey, deviceId);
  return deviceId;
}
