import { z } from "zod";

export const uploadHistoryQuery = z.object({
  q: z.string().trim().max(255).default(""),
  status: z.enum(["UPLOADING", "QUEUED", "PROCESSING", "READY", "ERROR", "CANCELLED"]).optional(),
  kind: z.enum(["movie", "episode"]).optional(),
  mode: z.enum(["local", "multipart"]).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export type UploadHistoryQuery = z.infer<typeof uploadHistoryQuery>;

export const uploadWatchQuery = z.object({
  watch: z.string().max(3_699).default("").transform((value) => value ? value.split(",") : [])
    .pipe(z.array(z.uuid()).max(100)),
});
