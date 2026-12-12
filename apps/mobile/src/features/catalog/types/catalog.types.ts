// Public catalog DTOs mirror web and the server projections (not the database models).
export type MediaType = "MOVIE" | "SERIES";
export type Locale = "es" | "en" | "pt";
export interface MediaCard {
  id: string;
  type: MediaType;
  title: string;
  originalTitle: string;
  overview: string;
  year: number | null;
  rating: number | null;
  poster: string | null;
  backdrop: string | null;
  progress?: number;
  episode?: {
    id: string;
    season: number;
    number: number;
    title: string;
    overview: string;
    still: string | null;
  };
}
export interface Episode {
  id: string;
  number: number;
  still: string | null;
  title: string;
  overview: string;
}
export interface Season {
  id: string;
  number: number;
  episodes: Episode[];
}
export interface Genre {
  id: string;
  name: string;
}
export interface Progress {
  episodeId: string | null;
  position: number;
  duration: number;
  completed: boolean;
}
export interface Details extends Omit<MediaCard, "progress"> {
  metadata: unknown;
  favorite: boolean;
  progress: Progress[];
  related: MediaCard[];
  genres: Genre[];
  seasons: Season[];
}
export interface CatalogQuery {
  locale: Locale;
  type?: MediaType;
  q?: string;
  genre?: string;
  year?: number;
  sort?: "recent" | "rating" | "title";
  page: number;
  limit?: number;
}
export type CatalogFilters = Omit<CatalogQuery, "page" | "locale">;
export interface HomeResponse {
  featured: MediaCard[];
  sections: {
    id: string;
    type: string;
    titleKey: string;
    titleParams?: Record<string, string>;
    items: MediaCard[];
  }[];
}
export interface FavoriteInput {
  profileId: string;
  mediaId: string;
  favorite: boolean;
}
