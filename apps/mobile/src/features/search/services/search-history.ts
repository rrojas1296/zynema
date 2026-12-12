import AsyncStorage from "@react-native-async-storage/async-storage";

// Serialize read/modify/write per scope so a slow hydration cannot overwrite a new search or clear.
const pending = new Map<string, Promise<unknown>>();
function serialize<T>(key: string, operation: () => Promise<T>): Promise<T> {
  const next = (pending.get(key) ?? Promise.resolve()).catch(() => undefined).then(operation);
  pending.set(key, next);
  void next
    .finally(() => {
      if (pending.get(key) === next) pending.delete(key);
    })
    .catch(() => undefined);
  return next;
}
async function read(key: string): Promise<string[]> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  return Array.isArray(parsed)
    ? [
        ...new Set(
          parsed
            .filter((entry): entry is string => typeof entry === "string" && Boolean(entry.trim()))
            .map((entry) => entry.trim().slice(0, 120)),
        ),
      ].slice(0, 12)
    : [];
}
export function loadSearchHistory(key: string) {
  return serialize(key, () => read(key));
}
export function rememberSearch(key: string, value: string) {
  return serialize(key, async () => {
    const previous = await read(key);
    const trimmed = value.trim().slice(0, 120);
    const next = [trimmed, ...previous.filter((entry) => entry !== trimmed)]
      .filter(Boolean)
      .slice(0, 12);
    await AsyncStorage.setItem(key, JSON.stringify(next));
    return next;
  });
}
export function clearSearchHistory(key: string) {
  return serialize(key, async () => {
    await AsyncStorage.removeItem(key);
    return [] as string[];
  });
}
