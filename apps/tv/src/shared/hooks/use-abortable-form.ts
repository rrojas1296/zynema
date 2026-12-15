import { useEffect, useRef, useState, type FormEvent } from "react";
import { describe } from "@/shared/http/api-error";

export function useAbortableForm(submit: (values: FormData, signal: AbortSignal) => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function run(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.current) return;
    const abort = new AbortController();
    request.current = abort;
    setBusy(true);
    setError("");
    try {
      await submit(new FormData(event.currentTarget), abort.signal);
    } catch (error) {
      if (!abort.signal.aborted) setError(typeof error === "string" ? error : describe(error));
    } finally {
      request.current = null;
      if (!abort.signal.aborted) setBusy(false);
    }
  }
  return { busy, error, run };
}
