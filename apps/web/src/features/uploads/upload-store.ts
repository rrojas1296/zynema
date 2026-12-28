import { create } from "zustand";
import { queryClient } from "@/lib/query-client";
import { useAuthStore } from "@/stores/auth-store";
import { useConnectionStore } from "@/stores/connection-store";
import { addEpisodeService } from "@/features/admin/services/operations-services";
import { resolveUploadTarget } from "./services/resolve-upload-target";
import { inferMediaName } from "@/features/imports/utils/infer-media-name";
import { queueTransport } from "./services/queue-transport";
import { queueStorageKey } from "./utils/queue-persistence";
import { inspectInBrowser } from "./utils/browser-inspection";
import { UploadManager } from "./upload-manager";
import type { UploadJob } from "./types";

export const useUploadQueue = create<{ jobs: UploadJob[]; warning?: string }>(() => ({ jobs: [] }));
export const uploadManager = new UploadManager({
  transport: queueTransport,
  inspect: inspectInBrowser,
  storage: {
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
    removeItem: (key) => localStorage.removeItem(key),
    key: (index) => localStorage.key(index),
    get length() {
      return localStorage.length;
    },
  },
  publish: (jobs, warning) => useUploadQueue.setState({ jobs, warning }),
  ready: () => {
    for (const queryKey of [
      ["admin", "media"],
      ["admin", "dashboard"],
      ["admin", "processing"],
      ["catalog"],
      ["home"],
      ["media"],
    ]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  },
  async lock(id, signal, run) {
    if (!navigator.locks) throw new Error("UPLOAD_BROWSER_LOCK_REQUIRED");
    await navigator.locks.request(`zynema-upload:${id}`, { ifAvailable: true }, async (lock) => {
      signal.throwIfAborted();
      if (!lock) throw new Error("UPLOAD_OTHER_TAB");
      await run();
    });
  },
  async resolve(job, signal) {
    const input = job.assignment;
    if (!input) throw new Error("UPLOAD_TARGET_REQUIRED");
    const parent = await resolveUploadTarget(input, signal);
    signal.throwIfAborted();
    const targetId =
      input.type === "MOVIE"
        ? parent
        : (
            await addEpisodeService({
              id: parent,
              season: input.season!,
              episode: input.episode!,
              title: inferMediaName(job.name).title || job.name,
              signal,
            })
          ).data.id;
    signal.throwIfAborted();
    return { ...job.target, targetId };
  },
});

// Synchronous ownership subscription prevents an old async job from making a request
// with the next account/server's credentials, even before React effects run.
export function startUploadRuntime() {
  const bind = () => {
    const { session, revision } = useAuthStore.getState();
    const { url, identity } = useConnectionStore.getState();
    const account = session?.account;
    const permitted = account && account.role !== "USER" && !account.mustChangePassword && url;
    uploadManager.bind(
      permitted ? JSON.stringify([url, identity, account.id, revision]) : null,
      permitted ? queueStorageKey(url, identity, account.id) : null,
    );
  };
  bind();
  const auth = useAuthStore.subscribe(bind);
  const connection = useConnectionStore.subscribe(bind);
  const tick = setInterval(() => uploadManager.tick(), 1000);
  const sync = setInterval(() => void uploadManager.sync(), 5000);
  const online = () => {
    uploadManager.tick();
    void uploadManager.sync();
  };
  const beforeUnload = (event: BeforeUnloadEvent) => {
    if (
      uploadManager.jobs.some(
        (job) => job.file && !["READY", "CANCELLED", "QUEUED", "PROCESSING"].includes(job.state),
      )
    ) {
      event.preventDefault();
      event.returnValue = "";
    }
  };
  const storageChanged = (event: StorageEvent) =>
    uploadManager.storageChanged(event.key, event.newValue);
  window.addEventListener("storage", storageChanged);
  window.addEventListener("online", online);
  window.addEventListener("focus", online);
  window.addEventListener("beforeunload", beforeUnload);
  return () => {
    auth();
    connection();
    clearInterval(tick);
    clearInterval(sync);
    window.removeEventListener("storage", storageChanged);
    window.removeEventListener("online", online);
    window.removeEventListener("focus", online);
    window.removeEventListener("beforeunload", beforeUnload);
    uploadManager.bind(null, null);
  };
}
