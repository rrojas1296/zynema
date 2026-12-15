import type { CatalogTab } from "@/features/catalog/types/catalog";

type Copy = readonly [es: string, en: string, pt: string];

export const catalogLabels: Record<CatalogTab, Copy> = {
  movies: ["Películas", "Movies", "Filmes"],
  series: ["Series", "Series", "Séries"],
  favorites: ["Mi lista", "My list", "Minha lista"],
  search: ["Buscar", "Search", "Buscar"],
};

export const catalogDescriptions: Record<CatalogTab, Copy> = {
  movies: [
    "Todas las películas de tu biblioteca.",
    "All movies in your library.",
    "Todos os filmes da sua biblioteca.",
  ],
  series: [
    "Explora tus series y encuentra el siguiente episodio.",
    "Browse your series and find the next episode.",
    "Explore suas séries e encontre o próximo episódio.",
  ],
  favorites: [
    "Los títulos que guardaste con este perfil.",
    "Titles you saved with this profile.",
    "Títulos salvos com este perfil.",
  ],
  search: [
    "Encuentra películas y series sin salir de tu biblioteca.",
    "Find movies and series in your library.",
    "Encontre filmes e séries na sua biblioteca.",
  ],
};
export const sectionLabels: Partial<Record<string, Copy>> = {
  resume: ["Continuar viendo", "Continue watching", "Continuar assistindo"],
  recommended: ["Recomendado para ti", "Recommended for you", "Recomendados para você"],
  recentMovies: ["Películas recientes", "Recent movies", "Filmes recentes"],
  recentSeries: ["Series recientes", "Recent series", "Séries recentes"],
  newEpisodes: ["Nuevos episodios", "New episodes", "Novos episódios"],
  popularMovies: ["Películas populares", "Popular movies", "Filmes populares"],
  popularSeries: ["Series populares", "Popular series", "Séries populares"],
  rated: ["Mejor valoradas", "Top rated", "Mais bem avaliados"],
  favorites: catalogLabels.favorites,
};
