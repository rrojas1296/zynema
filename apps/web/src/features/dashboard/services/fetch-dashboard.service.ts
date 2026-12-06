import type { DashboardStats } from "@/features/dashboard/types/dashboard.types";
import { api } from "@/lib/axios";
import type { HttpResponse } from "@/types/http.types";

export async function fetchDashboardService(signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<DashboardStats>>("/admin/dashboard", { signal });
  return data;
}
