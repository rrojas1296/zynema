import { z } from "zod";

export const serverUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .pipe(z.url())
  .refine((value) => {
    const url = new URL(value);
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
