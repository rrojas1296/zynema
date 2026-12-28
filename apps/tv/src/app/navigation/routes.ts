import type { Card, CatalogTab, Details } from "@/features/catalog/types/catalog";
import type { Target } from "@/features/playback/types/playback";

export type PlayerRoute = {
  name: "player";
  title: string;
  kind: Target["kind"];
  id: string;
  seasons?: Details["seasons"];
};
export type Route =
  | { name: "home" }
  | { name: "settings" }
  | { name: Exclude<CatalogTab, "search">; page: number; term: string }
  | { name: "search"; page: number; term: string; allResults?: boolean }
  | { name: "detail"; item: Card; episodeId?: string }
  | PlayerRoute;
export type Stage =
  | Route["name"]
  | "restore-loading"
  | "restore-error"
  | "connect"
  | "login"
  | "password"
  | "subscription"
  | "profiles";
export interface Entry {
  route: Route;
  focus?: string;
  scroll?: number;
}
