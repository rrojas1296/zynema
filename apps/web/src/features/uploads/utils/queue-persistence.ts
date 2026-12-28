import { z } from "zod";
import type { UploadJob } from "../types";

const target = z.object({
  storageId: z.uuid(),
  targetId: z.union([z.uuid(), z.literal("")]),
  kind: z.enum(["movie", "episode"]),
  folder: z.string().max(1024),
});
const assignment = z.object({
  operationId: z.uuid(),
  type: z.enum(["MOVIE", "SERIES"]),
  mediaId: z.uuid().optional(),
  tmdbId: z.number().int().positive().optional(),
  title: z.string().max(300).optional(),
  year: z.number().int().optional(),
  season: z.number().int().optional(),
  episode: z.number().int().optional(),
});
const record = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(255),
  size: z
    .number()
    .int()
    .positive()
    .max(64 * 1024 ** 3),
  lastModified: z.number().nonnegative(),
  target,
  assignment: assignment.optional(),
});
const persisted = z.object({ version: z.literal(1), jobs: z.array(record).max(100) });
export function queueStorageKey(server: string, identity: string | null, accountId: string) {
  return `zynema.uploads.v1:${JSON.stringify([server, identity, accountId])}`;
}
export function encodeQueue(jobs: UploadJob[]) {
  return JSON.stringify({
    version: 1,
    jobs: jobs
      .filter((job) => job.state !== "READY" && job.state !== "CANCELLED")
      .map(({ id, name, size, lastModified, target, assignment }) => ({
        id,
        name,
        size,
        lastModified,
        target,
        assignment,
      })),
  });
}
export function decodeQueue(raw: string | null): UploadJob[] {
  try {
    const parsed = persisted.safeParse(raw ? JSON.parse(raw) : null);
    if (!parsed.success) return [];
    const ids = new Set<string>();
    return parsed.data.jobs
      .filter((job) => !ids.has(job.id) && Boolean(ids.add(job.id)))
      .map((job) => ({ ...job, state: "NEEDS_FILE", bytes: 0, speed: 0 }));
  } catch {
    return [];
  }
}
export type QueueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;
export function readQueue(storage: QueueStorage, prefix: string): UploadJob[] {
  const legacy = decodeQueue(storage.getItem(prefix));
  for (const job of legacy) storage.setItem(`${prefix}:item:${job.id}`, encodeQueue([job]));
  if (legacy.length) storage.removeItem(prefix);
  const jobs: UploadJob[] = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (key?.startsWith(`${prefix}:item:`)) jobs.push(...decodeQueue(storage.getItem(key)));
  }
  return jobs
    .slice(-100)
    .map((job) =>
      storage.getItem(`${prefix}:cancel:${job.id}`) ? { ...job, state: "CANCELLING" } : job,
    );
}
export function writeQueue(storage: QueueStorage, prefix: string, jobs: UploadJob[]) {
  for (const job of jobs) {
    const key = `${prefix}:item:${job.id}`;
    if (job.state === "READY" || job.state === "CANCELLED") storage.removeItem(key);
    // Watching a server upload alone must not turn it into a local recovery on reload.
    else if (!job.remote && (job.file || job.server)) {
      const value = encodeQueue([job]);
      if (storage.getItem(key) !== value) storage.setItem(key, value);
    }
  }
}
export async function chunkChecksum(blob: Blob) {
  const hash = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
