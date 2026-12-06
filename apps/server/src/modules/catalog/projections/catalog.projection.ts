import type { Prisma } from "../../../generated/prisma/client.js";
import { availableEpisode } from "../utils/availability.js";

export const cardSelect = {
  id: true,
  type: true,
  originalTitle: true,
  year: true,
  rating: true,
  poster: true,
  backdrop: true,
  translations: {
    where: { deleted: false },
    select: { locale: true, title: true, overview: true },
  },
} satisfies Prisma.MediaSelect;
type CardSource = Prisma.MediaGetPayload<{ select: typeof cardSelect }>;

export function translated<T extends { locale: string }>(translations: T[], locale: string) {
  return (
    translations.find((item) => item.locale === locale) ??
    translations.find((item) => item.locale === "es") ??
    translations.find((item) => item.locale === "en") ??
    translations[0]
  );
}

export function card({ translations, ...item }: CardSource, locale: string) {
  const local = translated(translations, locale);
  return {
    ...item,
    title: local?.title || item.originalTitle,
    overview:
      local?.overview ||
      translated(
        translations.filter((t) => t.overview),
        "es",
      )?.overview ||
      "",
  };
}

export const genreSelect = {
  id: true,
  slug: true,
  translations: { where: { deleted: false }, select: { locale: true, name: true } },
} satisfies Prisma.GenreSelect;

export const seasonsSelect = {
  where: { deleted: false, episodes: { some: availableEpisode } },
  orderBy: { number: "asc" },
  select: {
    id: true,
    number: true,
    episodes: {
      where: availableEpisode,
      orderBy: { number: "asc" },
      select: {
        id: true,
        number: true,
        still: true,
        locales: {
          where: { deleted: false },
          select: { locale: true, title: true, overview: true },
        },
      },
    },
  },
} satisfies Prisma.Media$seasonsArgs;
