export interface Episode {
  id: string;
  number: number;
  title: string;
  overview: string;
  still: string | null;
}
export interface Card {
  id: string;
  title: string;
  type: "MOVIE" | "SERIES";
  overview: string;
  year: number | null;
  rating: number | null;
  poster: string | null;
  backdrop: string | null;
  progress?: number;
  episode?: Episode & { season: number };
}
export interface Details extends Omit<Card, "progress"> {
  originalTitle?: string;
  metadata?: unknown;
  favorite: boolean;
  genres: { id: string; name: string }[];
  progress: {
    episodeId: string | null;
    position: number;
    duration?: number | null;
    completed: boolean;
  }[];
  seasons: { id: string; number: number; episodes: Episode[] }[];
  related: Card[];
}
export interface HomeData {
  featured: Card[];
  sections: { id: string; type: string; titleParams?: { name?: string }; items: Card[] }[];
}

export type CatalogTab = "movies" | "series" | "favorites" | "search";
export type OpenTitle = (item: Card, episodeId?: string) => void;
