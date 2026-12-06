import { z } from "zod";
import { deviceSchema, emailSchema, passwordSchema } from "../../auth/schemas/auth.schemas.js";
import {
  browseSchema,
  directorySchema,
  storageCredentialsSchema,
  storageInputSchema,
} from "../../storage/schemas/storage.schemas.js";

export const setupSchema = z.object({
  server: z.object({
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().max(500).optional(),
    logo: z
      .url({ protocol: /^https$/ })
      .max(2048)
      .optional(),
  }),
  admin: z.object({
    name: z.string().trim().min(1).max(100),
    email: emailSchema,
    password: passwordSchema,
    confirmation: passwordSchema,
  }),
  storage: storageInputSchema,
  device: deviceSchema,
});
const storage = z.object({ credentials: storageCredentialsSchema });
export const setupTestSchema = storage;
export const setupBrowseSchema = storage.extend(browseSchema.shape);
export const setupDirectorySchema = storage.extend(directorySchema.shape);
