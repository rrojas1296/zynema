import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ConnectionState {
  url: string | null;
  selectedUrl: string | null;
  identity: string | null;
  select: (url: string, identity: string | null, selectedUrl?: string | null) => void;
}

export const useConnectionStore = create<ConnectionState>()(
  persist(
    (set) => ({
      url: null,
      selectedUrl: null,
      identity: null,
      select: (url, identity, selectedUrl = url) => set({ url, identity, selectedUrl }),
    }),
    {
      name: "zynema.connection.v1",
      partialize: ({ url, identity, selectedUrl }) => ({ url, identity, selectedUrl }),
    },
  ),
);

export function selectServerAddress({ selectedUrl, url }: ConnectionState) {
  // Older records may already have replaced the entered address with the web origin.
  return selectedUrl ?? (url !== window.location.origin ? url : null);
}
