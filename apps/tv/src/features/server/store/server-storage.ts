import { serverUrl } from "@/shared/http/urls";
import { readStorage, writeStorage } from "@/shared/storage/web-storage";

const serverKey = "zynema.tv.server.v1";

export function savedServer() {
  const value = readStorage(serverKey);
  if (!value) return "";
  try {
    return serverUrl(value);
  } catch {
    return "";
  }
}

export function saveServer(url: string) {
  writeStorage(serverKey, url);
}
