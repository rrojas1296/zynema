import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Locale } from "@/features/settings/types/preferences";
import type { Page } from "@/shared/http/page";
import { query } from "@/shared/http/query";
import type { Card, CatalogTab, Details, HomeData } from "../types/catalog";

export interface CatalogRequest {
  tab: CatalogTab;
  profileId: string;
  page: number;
  term: string;
}

export function fetchHome(
  api: AuthenticatedClient,
  profileId: string,
  locale: Locale,
  signal: AbortSignal,
) {
  return api.call<HomeData>(query("/home", { profileId, locale }), { signal });
}

export function fetchCatalog(
  api: AuthenticatedClient,
  { tab, profileId, page, term }: CatalogRequest,
  locale: Locale,
  signal: AbortSignal,
) {
  return api.call<Page<Card>>(
    query(`/${tab}`, { locale, profileId, page, limit: 24, ...(term ? { q: term } : {}) }),
    { signal },
  );
}

export function fetchTitle(
  api: AuthenticatedClient,
  id: string,
  type: Card["type"],
  profileId: string,
  locale: Locale,
  signal: AbortSignal,
) {
  const collection = type === "MOVIE" ? "movies" : "series";
  return api.call<Details>(
    query(`/${collection}/${encodeURIComponent(id)}`, { profileId, locale }),
    { signal },
  );
}

export function setTitleFavorite(
  api: AuthenticatedClient,
  profileId: string,
  mediaId: string,
  favorite: boolean,
) {
  return api.call<{ favorite: boolean }>("/favorites", {
    method: "PUT",
    body: { profileId, mediaId, favorite },
  });
}
