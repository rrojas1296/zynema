import { Heart, Info, Play, Plus } from "lucide-react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Card, Details } from "@/features/catalog/types/catalog";
import type { WatchTitle } from "@/features/catalog/types/watch-title";
import { useTitleDetails } from "@/features/catalog/hooks/use-title-details";
import { useDetailContent } from "@/features/catalog/hooks/use-detail-content";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Button } from "@/shared/components/button";
import { describe } from "@/shared/http/api-error";

export function HomeFeatureActions({
  api,
  profileId,
  item,
  watch,
  details,
}: {
  api: AuthenticatedClient;
  profileId: string;
  item: Card;
  watch: WatchTitle;
  details: () => void;
}) {
  const t = useCopy();
  const state = useTitleDetails(api, item, profileId);
  return (
    <div className="grid w-full gap-2">
      {state.value ? (
        <FeatureControls key={state.value.id} item={state.value} {...{ api, profileId, watch }} />
      ) : (
        <div className="flex flex-wrap gap-3" data-loading={state.error ? undefined : ""}>
          <Button variant="play" disabled>
            <Play size={20} aria-hidden="true" />
            {t("Reproducir", "Play", "Reproduzir")}
          </Button>
          <Button variant="secondary" disabled>
            <Plus size={20} aria-hidden="true" />
            {t("Mi lista", "My list", "Minha lista")}
          </Button>
        </div>
      )}
      {state.error ? (
        <p className="max-w-[30rem] text-sm text-brand-danger" role="alert">
          {describe(state.error)}
        </p>
      ) : null}
      <button
        type="button"
        className="tv-control mt-1 inline-flex min-h-[2.4rem] w-fit cursor-pointer items-center gap-2 rounded-full border border-ui-line px-3 py-1 text-[.73rem] font-medium text-ui-accent"
        data-focus="hero-details"
        onClick={details}
      >
        <Info size={17} aria-hidden="true" />
        {t("Más información", "More information", "Mais informações")}
      </button>
    </div>
  );
}

function FeatureControls({
  item,
  api,
  profileId,
  watch,
}: {
  item: Details;
  api: AuthenticatedClient;
  profileId: string;
  watch: WatchTitle;
}) {
  const t = useCopy();
  const { favorite, saving, error, nextUp, resume, playEpisode, toggleFavorite } = useDetailContent(
    { item, api, profileId, watch },
  );
  const playable = item.type === "MOVIE" || nextUp;
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="play"
          data-focus="hero-play"
          disabled={!playable}
          onClick={() =>
            nextUp ? playEpisode(nextUp.episode) : watch(item.title, "movie", item.id)
          }
        >
          <Play size={20} fill="currentColor" aria-hidden="true" />
          {resume
            ? t("Continuar viendo", "Continue watching", "Continuar assistindo")
            : t("Reproducir", "Play", "Reproduzir")}
        </Button>
        <Button
          variant="secondary"
          data-focus="hero-favorite"
          aria-pressed={favorite}
          aria-disabled={saving}
          onClick={() => void toggleFavorite()}
        >
          {favorite ? (
            <Heart size={20} fill="currentColor" aria-hidden="true" />
          ) : (
            <Plus size={20} aria-hidden="true" />
          )}
          {t("Mi lista", "My list", "Minha lista")}
        </Button>
      </div>
      {!playable ? (
        <p className="text-sm text-ui-accent">
          {t(
            "Todavía no hay episodios disponibles.",
            "No episodes available yet.",
            "Ainda não há episódios disponíveis.",
          )}
        </p>
      ) : null}
      {error ? (
        <p className="text-sm text-brand-danger" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}
