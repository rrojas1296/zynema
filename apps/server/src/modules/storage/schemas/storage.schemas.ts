import { z } from "zod";

export const storageKey = z
  .string()
  .max(1024)
  .refine(
    (key) =>
      key === "" ||
      key
        .split("/")
        .every(
          (part) =>
            part.length > 0 &&
            part.length <= 255 &&
            part !== "." &&
            part !== ".." &&
            !part.startsWith("..") &&
            !/[\\:]/u.test(part) &&
            !Array.from(part).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127),
        ),
  );

const commonRemote = {
  bucket: z.string().regex(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/),
  region: z.string().regex(/^[a-z]{2}(?:-[a-z0-9]+)+-\d+$/),
  accessKey: z.string().trim().min(1).max(256),
  secretKey: z.string().min(1).max(256),
  prefix: storageKey.default(""),
};

export const storageCredentialsSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("LOCAL"), root: z.string().trim().min(1).max(4096) }),
  z.object({ type: z.literal("AMAZON_S3"), ...commonRemote }),
  z
    .object({
      type: z.literal("BACKBLAZE_B2"),
      ...commonRemote,
      endpoint: z.url().refine((value) => {
        const url = new URL(value);
        return (
          value.replace(/\/$/, "") === url.origin &&
          url.protocol === "https:" &&
          /^s3\.[a-z0-9-]+\.backblazeb2\.com$/.test(url.hostname) &&
          !url.port
        );
      }),
    })
    .refine(
      ({ region, endpoint }) => new URL(endpoint).hostname === `s3.${region}.backblazeb2.com`,
    ),
]);
export type StorageCredentials = z.infer<typeof storageCredentialsSchema>;

export const storageInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  credentials: storageCredentialsSchema,
});

export const browseSchema = z.object({
  path: storageKey.default(""),
  q: z.string().trim().max(120).default(""),
  cursor: z.string().max(2048).optional(),
});

export const directorySchema = z.object({
  path: storageKey.default(""),
  name: storageKey.refine((value) => value !== "" && !value.includes("/")),
});
