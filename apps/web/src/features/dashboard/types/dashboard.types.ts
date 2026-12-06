export interface DashboardStats {
  movies: number;
  series: number;
  episodes: number;
  users: number;
  devices: number;
  streams: number;
  bytes: string;
  pending: number;
  errors: number;
  recentImports: { id: string; type: "MOVIE" | "SERIES"; status: string; createdAt: string }[];
  activity: { id: string; action: string; createdAt: string }[];
}
