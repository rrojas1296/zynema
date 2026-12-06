import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useUiStore = create<{ collapsed: boolean; toggleSidebar: () => void }>()(
  persist(
    (set) => ({
      collapsed: false,
      toggleSidebar: () => set(({ collapsed }) => ({ collapsed: !collapsed })),
    }),
    { name: "zynema.ui.v1", partialize: ({ collapsed }) => ({ collapsed }) },
  ),
);
