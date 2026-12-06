import type { StateStorage } from "zustand/middleware";

// Storage may be blocked or full. Authentication still works in memory in that case.
export const sessionTabStorage: StateStorage = {
  getItem: (name) => {
    try {
      return window.sessionStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      window.sessionStorage.setItem(name, value);
    } catch {
      // Keep the current in-memory session when browser storage is unavailable.
    }
  },
  removeItem: (name) => {
    try {
      window.sessionStorage.removeItem(name);
    } catch {
      // The in-memory session is cleared regardless of browser storage access.
    }
  },
};
