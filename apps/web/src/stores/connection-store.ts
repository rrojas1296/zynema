import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ConnectionState {
  url: string | null;
  identity: string | null;
  select: (url: string, identity: string | null) => void;
}

export const useConnectionStore = create<ConnectionState>()(
  persist(
    (set) => ({ url: null, identity: null, select: (url, identity) => set({ url, identity }) }),
    { name: "zynema.connection.v1", partialize: ({ url, identity }) => ({ url, identity }) },
  ),
);
