import { uuid } from "expo";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { z } from "zod";
import type { DeviceInput } from "@/types/auth";

let installation: Promise<string> | undefined;
function installationId(): Promise<string> {
  if (!installation) {
    installation = (async () => {
      if (!(await SecureStore.isAvailableAsync())) throw new Error("SECURE_STORAGE_UNAVAILABLE");
      const key = "zynema.mobile.installation.v1";
      const saved = await SecureStore.getItemAsync(key);
      if (saved !== null) return z.uuid().parse(saved);
      const id = uuid.v4();
      await SecureStore.setItemAsync(key, id, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
      return id;
    })().catch((error: unknown) => {
      installation = undefined;
      throw error;
    });
  }
  return installation;
}
export async function deviceService(): Promise<DeviceInput> {
  return {
    installationId: await installationId(),
    name: (Constants.deviceName || `Zynema ${Platform.OS}`).slice(0, 100),
    platform: Platform.OS,
    type: "MOBILE",
  };
}
