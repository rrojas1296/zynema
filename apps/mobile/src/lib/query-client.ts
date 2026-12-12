import { QueryClient } from "@tanstack/react-query";
import axios from "axios";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      retry: (count, error) => {
        if (axios.isCancel(error)) return false;
        if (axios.isAxiosError(error) && error.response && error.response.status < 500)
          return false;
        return count < 2;
      },
    },
    mutations: { retry: false },
  },
});
