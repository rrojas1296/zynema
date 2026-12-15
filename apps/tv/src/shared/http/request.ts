import { ApiError } from "./api-error";

export interface RequestOptions {
  method?: string;
  body?: object;
  signal?: AbortSignal;
}
export async function request<T>(
  origin: string,
  path: string,
  options: RequestOptions = {},
  token?: string,
): Promise<T> {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\"))
    throw new Error("Invalid API path");
  const abort = new AbortController();
  const cancel = () => abort.abort();
  if (options.signal?.aborted) cancel();
  options.signal?.addEventListener("abort", cancel, { once: true });
  const timeout = window.setTimeout(cancel, 10000);
  try {
    const res = await fetch(`${origin}/api${path}`, {
      method: options.method ?? "GET",
      signal: abort.signal,
      credentials: "omit",
      redirect: "error",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    if (res.status === 204) return undefined as T;
    const body = (await res.json().catch(() => null)) as { data?: T; message?: string } | null;
    if (!res.ok) throw new ApiError(res.status, body?.message ?? "");
    if (!body || !("data" in body)) throw new ApiError(0, "INCOMPATIBLE_SERVER");
    return body.data as T;
  } catch (error) {
    if (error instanceof ApiError || options.signal?.aborted) throw error;
    throw new ApiError(0, abort.signal.aborted ? "TIMEOUT" : "NETWORK");
  } finally {
    window.clearTimeout(timeout);
    options.signal?.removeEventListener("abort", cancel);
  }
}
