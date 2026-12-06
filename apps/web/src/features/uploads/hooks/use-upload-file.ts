import { useMutation, useQueryClient } from "@tanstack/react-query";
import { v4 } from "@/lib/installation-id";
import {
  abortUploadService,
  completeUploadService,
  putLocalBytesService,
  putRemotePartService,
  signPartService,
  startUploadService,
} from "@/features/uploads/services/upload-services";

type Target = { storageId: string; targetId: string; kind: "movie" | "episode"; folder: string };
interface Run {
  file: File;
  target: Target;
  signal: AbortSignal;
  progress: (bytes: number) => void;
  cleanupId?: string;
  session?: (id: string | undefined) => void;
}

async function upload({ file, target, signal, progress, cleanupId, session }: Run) {
  if (cleanupId) {
    const result = await abortUploadService(cleanupId);
    session?.(undefined);
    if (result === "READY") return;
  }
  signal.throwIfAborted();
  const id = v4();
  session?.(id);
  try {
    // Creation must settle before cancellation: its client-chosen ID stays addressable
    // even when the response is lost. DELETE waits for server-side creation to finish.
    const { data: plan } = await startUploadService({
      ...target,
      id,
      originalName: file.name,
      size: file.size,
    });
    signal.throwIfAborted();
    if (plan.mode === "local") {
      await putLocalBytesService(plan.id, file, signal, progress);
      session?.(undefined);
      return;
    }
    let part = 1;
    for (let offset = 0; offset < file.size; offset += plan.partSize) {
      signal.throwIfAborted();
      const chunk = file.slice(offset, offset + plan.partSize);
      const { data } = await signPartService(plan.id, part++, signal);
      try {
        await putRemotePartService(data.url, chunk, signal, (size) => progress(offset + size));
      } catch (error) {
        if (signal.aborted) throw error;
        await putRemotePartService(data.url, chunk, signal, (size) => progress(offset + size));
      }
      progress(offset + chunk.size);
    }
    await completeUploadService(plan.id, signal);
    session?.(undefined);
  } catch (error) {
    const result = await abortUploadService(id);
    session?.(undefined);
    if (result === "READY") return;
    throw error;
  }
}

export function useUploadFile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: upload,
    gcTime: 0,
    onSuccess: async () => {
      await Promise.all(
        [
          ["admin", "media"],
          ["admin", "dashboard"],
          ["admin", "processing"],
          ["catalog"],
          ["home"],
          ["media"],
          ["favorites"],
        ].map((queryKey) => client.invalidateQueries({ queryKey })),
      );
    },
  });
}
