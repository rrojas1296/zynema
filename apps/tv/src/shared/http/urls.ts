import { ApiError } from "./api-error";

function permitsHttp(url: URL) {
  return (
    import.meta.env.DEV &&
    url.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  );
}

export function serverUrl(value: string) {
  try {
    const text = value.trim();
    if (!text || /[\s\\]/.test(text)) throw new Error();
    const url = new URL(text.includes("://") ? text : `https://${text}`);
    if (
      (url.protocol !== "https:" && !permitsHttp(url)) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== "/"
    )
      throw new Error();
    return url.origin;
  } catch {
    throw new ApiError(0, "INVALID_SERVER");
  }
}

export function mediaUrl(value: string | null | undefined, origin: string) {
  if (!value) return undefined;
  try {
    const url = new URL(value, origin);
    if (
      (url.protocol === "https:" || (url.origin === origin && permitsHttp(url))) &&
      !url.username &&
      !url.password
    )
      return url.href;
  } catch {
    /* Missing artwork has a local fallback. */
  }
  return undefined;
}
