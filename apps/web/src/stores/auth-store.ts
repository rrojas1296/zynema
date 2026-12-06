import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Account, Session } from "@/features/auth/types/auth.types";
import { storedSessionSchema } from "@/features/auth/schemas/stored-session";
import { sessionTabStorage } from "@/lib/session-storage";
import { useConnectionStore } from "@/stores/connection-store";

const authStorageKey = "zynema.auth.tab.v1";

interface AuthState {
  session: Session | null;
  profileId: string | null;
  serverUrl: string | null;
  serverIdentity: string | null;
  revision: number;
  authenticate: (session: Session) => void;
  rotate: (session: Session) => void;
  updateAccount: (account: Account) => void;
  selectProfile: (id: string | null) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      session: null,
      profileId: null,
      serverUrl: null,
      serverIdentity: null,
      revision: 0,
      authenticate: (session) => {
        sessionTabStorage.removeItem(authStorageKey);
        const { url, identity } = useConnectionStore.getState();
        set((state) => ({
          session,
          profileId: null,
          serverUrl: url,
          serverIdentity: identity,
          revision: state.revision + 1,
        }));
      },
      rotate: (session) => set({ session }),
      updateAccount: (account) =>
        set(({ session }) => ({ session: session ? { ...session, account } : null })),
      selectProfile: (profileId) => set({ profileId }),
      clear: () => {
        sessionTabStorage.removeItem(authStorageKey);
        set((state) => ({
          session: null,
          profileId: null,
          serverUrl: null,
          serverIdentity: null,
          revision: state.revision + 1,
        }));
      },
    }),
    {
      name: authStorageKey,
      storage: createJSONStorage(() => sessionTabStorage),
      partialize: ({ session, profileId, serverUrl, serverIdentity }) => ({
        session,
        profileId,
        serverUrl,
        serverIdentity,
      }),
      merge: (persisted, current) => {
        const stored = storedSessionSchema.safeParse(persisted);
        const { url, identity } = useConnectionStore.getState();
        if (
          !stored.success ||
          stored.data.serverUrl !== url ||
          stored.data.serverIdentity !== identity
        )
          return current;
        return { ...current, ...stored.data };
      },
    },
  ),
);
