import { readBrowserInspection } from "./read-browser-inspection";

self.addEventListener("message", async ({ data: file }: MessageEvent<File>) => {
  try {
    self.postMessage(await readBrowserInspection(file));
  } catch {
    self.postMessage(undefined);
  }
}, { once: true });
