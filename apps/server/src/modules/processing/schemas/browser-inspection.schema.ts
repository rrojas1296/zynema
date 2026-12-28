import { z } from "zod";

const codec = z.string().min(1).max(100).regex(/^[a-z0-9._-]+$/i);

// Hints from the authorized uploader, not proof of the stored object's contents.
export const browserInspectionSchema = z.object({
  duration: z.number().positive().max(7 * 86_400),
  width: z.number().int().positive().max(16_384),
  height: z.number().int().positive().max(16_384),
  codec,
  codecString: codec,
  hdr: z.boolean().optional(),
  tracks: z.array(z.object({
    index: z.number().int().min(0).max(65_535),
    type: z.enum(["audio", "subtitle"]),
    codec,
    codecString: codec.nullable(),
    language: z.string().regex(/^[a-z]{2,3}$/i).nullable(),
    title: z.string().max(120).nullable(),
    channels: z.number().int().positive().max(64).nullable(),
  }).refine((track) => track.type !== "audio" || track.codecString !== null)).max(32),
});

export type BrowserInspection = z.infer<typeof browserInspectionSchema>;
