import type { BrowserInspection } from "../types";

export function inspectInBrowser(file: File, signal: AbortSignal) {
  return new Promise<BrowserInspection | undefined>((resolve) => {
    if (signal.aborted) return resolve(undefined);
    let worker: Worker;
    try {
      worker = new Worker(new URL("./browser-inspection.worker.ts", import.meta.url), { type: "module" });
    } catch {
      return resolve(undefined);
    }
    const finish = (result?: BrowserInspection) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      worker.terminate();
      resolve(result);
    };
    const onAbort = () => finish();
    const timer = setTimeout(onAbort, 8_000);
    signal.addEventListener("abort", onAbort, { once: true });
    worker.onmessage = (event: MessageEvent<BrowserInspection | undefined>) => finish(event.data);
    worker.onerror = onAbort;
    worker.onmessageerror = onAbort;
    try {
      worker.postMessage(file);
    } catch {
      finish();
    }
  });
}
