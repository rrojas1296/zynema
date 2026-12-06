import { z } from "zod";
export const profileSchema = z.object({
  name: z.string().trim().min(1).max(50),
  avatar: z
    .url({ protocol: /^https$/ })
    .max(2048)
    .nullable()
    .optional(),
});
