import { z } from "zod";

function withServerProtocol(value: string): string {
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(value)) return value;
  const candidate = value.startsWith("//") ? `https:${value}` : `https://${value}`;
  try {
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase();
    const local =
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      (!host.includes(".") && !host.startsWith("[")) ||
      /^(127|10)\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^169\.254\./.test(host) ||
      host === "0.0.0.0" ||
      host === "[::1]" ||
      /^\[(f[cd][\da-f]{2}:|fe[89ab][\da-f]:)/.test(host);
    if (local) url.protocol = "http:";
    return url.href;
  } catch {
    // Leave malformed input to the schema so validation never throws.
    return candidate;
  }
}

export const serverUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .transform(withServerProtocol)
  .pipe(z.url())
  .refine((value) => {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      return false;
    }
    return (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      ["/", "/api", "/api/"].includes(url.pathname)
    );
  });

export function normalizeServerUrl(raw: string) {
  const parsed = serverUrlSchema.safeParse(raw);
  if (!parsed.success) throw new Error("INVALID_URL");
  const url = new URL(parsed.data);
  if (
    location.protocol === "https:" &&
    url.protocol === "http:" &&
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  )
    throw new Error("MIXED_CONTENT");
  return url.origin;
}
