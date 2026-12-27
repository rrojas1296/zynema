import { z } from "zod";
import { storageKey } from "../../storage/schemas/storage.schemas.js";

const translation = z.object({
  locale: z.enum(["es", "en", "pt"]),
  title: z.string().trim().min(1).max(300),
  overview: z.string().max(10_000),
});
const basic = z.object({
  storageId: z.uuid(),
  tmdbId: z.number().int().positive().optional(),
  mediaId: z.uuid().optional(),
  title: z.string().trim().min(1).max(300).optional(),
  year: z.number().int().min(1870).max(2200).optional(),
  translations: z.array(translation).max(3).optional(),
  genres: z.array(z.uuid()).max(30).optional(),
});
const key = storageKey.refine(Boolean);
const fileTarget = basic.omit({ storageId: true });
export const mediaTargetSchema = fileTarget
  .extend({
    type: z.enum(["MOVIE", "SERIES"]),
    operationId: z
      .uuid()
      .transform((value) => value.toLowerCase())
      .optional(),
  })
  .refine(
    (target) =>
      Number(Boolean(target.tmdbId)) +
        Number(Boolean(target.mediaId)) +
        Number(Boolean(target.title)) ===
      1,
  );
export type MediaTargetInput = z.infer<typeof mediaTargetSchema>;
export const importSchema = z
  .discriminatedUnion("type", [
    basic.extend({
      type: z.literal("MOVIE"),
      files: z.array(fileTarget.extend({ key })).min(1).max(5),
    }),
    basic.extend({
      type: z.literal("SERIES"),
      files: z
        .array(
          fileTarget.extend({
            key,
            season: z.number().int().min(0).max(999),
            episode: z.number().int().min(1).max(9999),
          }),
        )
        .min(1)
        .max(5),
    }),
  ])
  .refine((input) =>
    input.files.every((file) => {
      const target = file.tmdbId || file.mediaId || file.title ? file : input;
      return (
        Number(Boolean(target.tmdbId)) +
          Number(Boolean(target.mediaId)) +
          Number(Boolean(target.title)) ===
        1
      );
    }),
  )
  .refine(({ files }) => new Set(files.map((file) => file.key)).size === files.length)
  .refine(
    ({ translations }) =>
      !translations ||
      new Set(translations.map(({ locale }) => locale)).size === translations.length,
  );
export type ImportInput = z.infer<typeof importSchema>;
