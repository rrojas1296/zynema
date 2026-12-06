import { z } from "zod";

export const playbackTarget = z.object({
  profileId: z.uuid(),
  kind: z.enum(["movie", "episode"]),
  id: z.uuid(),
});
export const authorizePlayback = playbackTarget.extend({
  fileId: z.uuid(),
  previousId: z.uuid().optional(),
});
export const playbackId = z.object({ sessionId: z.uuid() });
export const saveProgress = playbackId.extend({
  position: z.number().min(0).max(86400),
  completed: z.boolean().default(false),
});
