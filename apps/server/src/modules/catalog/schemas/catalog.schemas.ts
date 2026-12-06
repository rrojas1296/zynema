import { z } from "zod";
import { paginationSchema } from "../../../common/utils/pagination.js";

export const localeSchema = z.enum(["es", "en", "pt"]).default("es");
export const catalogSchema = paginationSchema.extend({
  locale: localeSchema,
  type: z.enum(["MOVIE", "SERIES"]).optional(),
  genre: z.uuid().optional(),
  year: z.coerce.number().int().min(1870).max(2200).optional(),
  sort: z.enum(["recent", "rating", "title"]).default("recent"),
});
export const detailsSchema = z.object({ locale: localeSchema, profileId: z.uuid().optional() });
