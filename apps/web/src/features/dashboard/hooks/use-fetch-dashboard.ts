import { useQuery } from "@tanstack/react-query";
import { fetchDashboardService } from "@/features/dashboard/services/fetch-dashboard.service";

export function useFetchDashboard() {
  return useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: ({ signal }) => fetchDashboardService(signal),
  });
}
