import type { Prisma } from "../../../generated/prisma/client.js";

export const readyFile = {
  deleted: false,
  status: "READY",
  storage: { enabled: true, deleted: false },
} satisfies Prisma.MediaFileWhereInput;
export const availableEpisode = {
  deleted: false,
  enabled: true,
  files: { some: readyFile },
} satisfies Prisma.EpisodeWhereInput;
export const availableMedia = {
  deleted: false,
  enabled: true,
  OR: [
    { type: "MOVIE", files: { some: readyFile } },
    { type: "SERIES", seasons: { some: { deleted: false, episodes: { some: availableEpisode } } } },
  ],
} satisfies Prisma.MediaWhereInput;
export const playableFile = {
  ...readyFile,
  OR: [
    { media: { deleted: false, enabled: true, type: "MOVIE" } },
    {
      episode: {
        deleted: false,
        enabled: true,
        season: { deleted: false, media: { deleted: false, enabled: true, type: "SERIES" } },
      },
    },
  ],
} satisfies Prisma.MediaFileWhereInput;
