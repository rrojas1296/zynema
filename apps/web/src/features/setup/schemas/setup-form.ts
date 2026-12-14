import { z } from "zod";
import type { StorageCredentials } from "@/features/storage/types/storage.types";

export const setupSteps = ["server", "admin", "storage", "review"] as const;
export type SetupStep = (typeof setupSteps)[number];

export const serverFields = z.object({
  serverName: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500),
  logo: z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(2048)]),
});
export const adminFields = z.object({
  adminName: z.string().trim().min(1).max(100),
  email: z.email().max(254),
  password: z.string().min(12).max(128),
  confirmation: z.string().min(12).max(128),
});
export const storageFields = z.object({
  storageName: z.string().trim().min(1).max(100),
  type: z.enum(["LOCAL", "AMAZON_S3", "BACKBLAZE_B2"]),
  root: z.string().max(4096),
  bucket: z.string().max(63),
  region: z.string().max(100),
  accessKey: z.string().max(256),
  secretKey: z.string().max(256),
  endpoint: z.string().max(2048),
  prefix: z.string().max(1024),
});

export const remoteStorageFields = [
  ["bucket", "bucket"],
  ["region", "region"],
  ["accessKey", "key", "b2KeyId"],
  ["secretKey", "secret", "b2ApplicationKey"],
] as const;

const form = serverFields.extend(adminFields.shape).extend(storageFields.shape);
export type SetupForm = z.infer<typeof form>;

export const storageDefaults: z.infer<typeof storageFields> = {
  storageName: "",
  type: "LOCAL",
  root: "/media",
  bucket: "",
  region: "",
  accessKey: "",
  secretKey: "",
  endpoint: "",
  prefix: "",
};

export const setupDefaults: SetupForm = {
  serverName: "",
  description: "",
  logo: "",
  adminName: "",
  email: "",
  password: "",
  confirmation: "",
  ...storageDefaults,
};

export function buildCredentials(input: z.infer<typeof storageFields>): StorageCredentials {
  const values = storageFields.parse(input);
  if (values.type === "LOCAL") {
    if (!values.root.startsWith("/")) throw new Error("VALIDATION_FAILED");
    return { type: "LOCAL", root: values.root };
  }
  const { type, bucket, region, accessKey, secretKey, prefix, endpoint } = values;
  if (!bucket || !region || !accessKey || !secretKey) throw new Error("VALIDATION_FAILED");
  if (type === "BACKBLAZE_B2") {
    if (!z.url({ protocol: /^https$/ }).safeParse(endpoint).success)
      throw new Error("VALIDATION_FAILED");
    return { type, bucket, region, accessKey, secretKey, prefix, endpoint };
  }
  return { type, bucket, region, accessKey, secretKey, prefix };
}
