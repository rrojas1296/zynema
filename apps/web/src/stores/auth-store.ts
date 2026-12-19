import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Account, Session } from "@/features/auth/types/auth.types";
import { storedProfileSchema, storedSessionSchema } from "@/features/auth/schemas/stored-session";
import { usesWebSession } from "@/features/auth/utils/web-session";
import { sessionTabStorage } from "@/lib/session-storage";
import { useConnectionStore } from "@/stores/connection-store";

const authStorageKey = "zynema.auth.tab.v1";

interface AuthState {
  session: Session | null;
  profileId: string | null;
  profileAccountId: string | null;
  serverUrl: string | null;
  serverIdentity: string | null;
  revision: number;
  checked: boolean;
  authenticate: (session: Session) => void;
  rotate: (session: Session) => void;
  updateAccount: (account: Account) => void;
  selectProfile: (id: string | null) => void;
  clear: (restoreOnEntry?: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      session: null,
      profileId: null,
      profileAccountId: null,
      serverUrl: null,
      serverIdentity: null,
      revision: 0,
      checked: false,
      authenticate: (session) => {
        sessionTabStorage.removeItem(authStorageKey);
        const { url, identity } = useConnectionStore.getState();
        set((state) => ({
          session,
          profileId: null,
          profileAccountId: session.account.id,
          serverUrl: url,
          serverIdentity: identity,
          checked: true,
          revision: state.revision + 1,
        }));
      },
      rotate: (session) => {
        const { url, identity } = useConnectionStore.getState();
        set((state) => ({
          session,
          profileId: state.profileAccountId === session.account.id ? state.profileId : null,
          profileAccountId: session.account.id,
          serverUrl: url,
          serverIdentity: identity,
          checked: true,
        }));
      },
      updateAccount: (account) =>
        set(({ session }) => ({ session: session ? { ...session, account } : null })),
      selectProfile: (profileId) => set({ profileId }),
      clear: (restoreOnEntry = false) => {
        sessionTabStorage.removeItem(authStorageKey);
        set((state) => ({
          session: null,
          profileId: null,
          profileAccountId: null,
          serverUrl: null,
          serverIdentity: null,
          checked: !restoreOnEntry,
          revision: state.revision + 1,
        }));
      },
    }),
    {
      name: authStorageKey,
      storage: createJSONStorage(() => sessionTabStorage),
      partialize: ({ session, profileId, profileAccountId, serverUrl, serverIdentity }) => ({
        // Cookie-backed credentials (including the access token) stay out of Web Storage.
        session: session?.refreshToken && !usesWebSession(serverUrl) ? session : null,
        profileId,
        profileAccountId,
        serverUrl,
        serverIdentity,
      }),
      merge: (persisted, current) => {
        const { url, identity } = useConnectionStore.getState();
        const web = usesWebSession(url);
        const stored = (web ? storedProfileSchema : storedSessionSchema).safeParse(persisted);
        if (
          !stored.success ||
          stored.data.serverUrl !== url ||
          stored.data.serverIdentity !== identity
        )
          return current;
        if ("session" in stored.data) {
          return { ...current, ...stored.data, profileAccountId: stored.data.session.account.id };
        }
        return { ...current, ...stored.data };
      },
    },
  ),
);
