// Origin-scoped encryption at rest; same-origin scripts can still use the key.
const database = "zynema-tv-session";
const storeName = "credentials";
const active = "active";

export interface SavedSession {
  owner: string;
  url: string;
  serverId: string;
  refreshToken: string;
}
interface Record {
  owner: string;
  url: string;
  serverId: string;
  key: CryptoKey;
  iv: Uint8Array<ArrayBuffer>;
  encrypted: ArrayBuffer;
}

let queue = Promise.resolve();
export function withSessionLock<T>(work: () => Promise<T>): Promise<T> {
  // Serialize this app instance, plus other tabs where Web Locks is available.
  const result = queue.then(async () => {
    let entered = false;
    try {
      if (window.isSecureContext && navigator.locks) {
        return await navigator.locks.request(database, () => {
          entered = true;
          return work();
        });
      }
    } catch (error) {
      if (entered) throw error;
    }
    return work();
  });
  queue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

export function canRememberSession() {
  return window.isSecureContext && !!globalThis.crypto?.subtle && !!globalThis.indexedDB;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(database, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onerror = () => reject(request.error);
    let blocked = false;
    request.onblocked = () => {
      blocked = true;
      reject(new Error("VAULT_BLOCKED"));
    };
    request.onsuccess = () => {
      if (blocked) request.result.close();
      else resolve(request.result);
    };
  });
}

async function transaction<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const req = work(tx.objectStore(storeName));
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error ?? new Error("VAULT_ABORTED"));
    });
  } finally {
    db.close();
  }
}

function additionalData(record: Pick<Record, "owner" | "url" | "serverId">) {
  return new TextEncoder().encode(JSON.stringify([record.owner, record.url, record.serverId]));
}

/** These operations are called within withSessionLock, including refresh rotation. */
export async function readSession(): Promise<SavedSession | null> {
  if (!canRememberSession()) return null;
  const record = (await transaction("readonly", (store) => store.get(active))) as
    | Record
    | undefined;
  if (!record) return null;
  try {
    if (!record.owner || !record.url || !record.serverId || record.key.extractable)
      throw new Error("INVALID_RECORD");
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: record.iv, additionalData: additionalData(record) },
      record.key,
      record.encrypted,
    );
    const refreshToken = new TextDecoder().decode(plaintext);
    if (!refreshToken || refreshToken.length > 120) throw new Error("INVALID_RECORD");
    return { owner: record.owner, url: record.url, serverId: record.serverId, refreshToken };
  } catch {
    await clearSession();
    return null;
  }
}

export async function writeSession({ owner, url, serverId, refreshToken }: SavedSession) {
  if (!canRememberSession()) return false;
  try {
    const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
      "encrypt",
      "decrypt",
    ]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const metadata = { owner, url, serverId };
    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: additionalData(metadata) },
      key,
      new TextEncoder().encode(refreshToken),
    );
    await transaction("readwrite", (store) =>
      store.put({ ...metadata, key, iv, encrypted } satisfies Record, active),
    );
    return true;
  } catch {
    return false;
  }
}

export async function clearSession() {
  if (!canRememberSession()) return;
  await transaction("readwrite", (store) => store.delete(active));
}
