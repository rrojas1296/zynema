import { lazy, Suspense, type RefObject } from "react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { PlayerRoute } from "@/app/navigation/routes";
import type { Preferences } from "@/features/settings/types/preferences";
import type { Profile } from "@/features/profiles/types/profile";

import { useCopy } from "@/features/settings/hooks/use-locales";

const Player = lazy(() => import("@/features/playback/components/player-screen"));

export function PlaybackRoute({
  view,
  api,
  route,
  profile,
  preferences,
  back,
  selectEpisode,
}: {
  view: RefObject<HTMLDivElement | null>;
  api: AuthenticatedClient;
  route: PlayerRoute;
  profile: Profile;
  preferences: Preferences;
  back: () => void;
  selectEpisode: (id: string) => void;
}) {
  const t = useCopy();
  return (
    <div
      className="min-h-screen bg-black text-ui-ink outline-none [&_[data-focus]:focus]:z-10 [&_[data-focus]:focus]:outline-3 [&_[data-focus]:focus]:outline-offset-4 [&_[data-focus]:focus]:outline-focus"
      ref={view}
      data-remote-scope
      tabIndex={-1}
    >
      <Suspense
        fallback={
          <p
            className="flex items-center gap-2 p-[1.2rem] text-[#d4ccde] [&_span]:size-2 [&_span]:rounded-full [&_span]:bg-[#c18aff]"
            data-loading
          >
            {t("Cargando reproductor…", "Loading player…", "Carregando reprodutor…")}
          </p>
        }
      >
        <Player
          key={route.id}
          api={api}
          title={route.title}
          preferences={preferences}
          target={{ profileId: profile.id, kind: route.kind, id: route.id }}
          exit={back}
          seasons={route.seasons}
          selectEpisode={selectEpisode}
        />
      </Suspense>
    </div>
  );
}
