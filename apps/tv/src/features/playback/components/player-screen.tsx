import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Film,
  ListVideo,
  LoaderCircle,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Settings2,
  SkipBack,
  SkipForward,
  Tv,
  TriangleAlert,
} from "lucide-react";
import type { Details } from "@/features/catalog/types/catalog";
import type { Target } from "@/features/playback/types/playback";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Preferences } from "@/features/settings/types/preferences";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { usePlayer } from "@/features/playback/hooks/use-player";
import { usePlayerChrome } from "@/features/playback/hooks/use-player-chrome";
import { Button } from "@/shared/components/button";
import { PlayerEpisodes } from "./player-episodes";
import { PlayerOptions } from "./player-options";
import { PlayerPanel } from "./player-panel";
import { PlayerTimeline } from "./player-timeline";

const pill =
  "min-h-12! border-white/20! tv-surface-panel! hover:tv-surface-selected! focus:tv-surface-selected!";
const jump = `${pill} min-w-[3.5rem] flex-col gap-0.5! px-2!`;
const episodeAction = `${pill} min-h-14! min-w-[5rem] flex-col gap-1! px-2.5! sm:min-w-[6.75rem] sm:px-3!`;
const feedback =
  "grid max-w-xl justify-items-center gap-3 rounded-2xl border border-white/20 tv-surface-panel p-[clamp(.9rem,2.6vw,1.65rem)] text-center shadow-xl";

export default function Player({
  api,
  target,
  title,
  preferences,
  exit,
  seasons,
  selectEpisode,
}: {
  api: AuthenticatedClient;
  target: Target;
  title: string;
  preferences: Preferences;
  exit: () => void;
  seasons?: Details["seasons"];
  selectEpisode: (id: string) => void;
}) {
  const t = useCopy();
  const [menu, setMenu] = useState<"options" | "episodes" | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const episodes = useMemo(
    () =>
      seasons?.flatMap((season) =>
        season.episodes.map((episode) => ({ ...episode, season: season.number })),
      ) ?? [],
    [seasons],
  );
  const index = episodes.findIndex((episode) => episode.id === target.id);
  const current = episodes[index];
  const previous = index > 0 ? episodes[index - 1] : undefined;
  const next = index >= 0 ? episodes[index + 1] : undefined;
  const series = target.kind === "episode";
  const player = usePlayer({
    api,
    target,
    preferences,
    exit,
    next: next ? () => selectEpisode(next.id) : undefined,
    menuOpen: menu !== null,
  });
  const {
    loading,
    leaving,
    error,
    ended,
    countdown,
    playing,
    buffering,
    duration,
    video,
    videoEvents,
  } = player;
  const busy = loading || leaving;
  const ready = !busy && !error && Boolean(duration);
  const { show, interact, wakeButton, playButton } = usePlayerChrome(
    playing,
    busy || buffering || ended || Boolean(error) || menu !== null,
  );
  const nextButton = useRef<HTMLButtonElement>(null);
  const replayButton = useRef<HTMLButtonElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  const restoreTransport = useRef(false);

  useLayoutEffect(() => {
    if (ended && !menu && !busy && document.activeElement === document.body) {
      (nextButton.current ?? replayButton.current)?.focus();
    }
  }, [busy, ended, menu]);
  useLayoutEffect(() => {
    if (busy || ended || !show || !restoreTransport.current) return;
    const target = error ? retryButton.current : ready ? playButton.current : null;
    if (target) {
      restoreTransport.current = false;
      target.focus();
    }
  }, [busy, ended, error, playButton, ready, show]);

  function openMenu(panel: NonNullable<typeof menu>) {
    player.cancelAutoplay();
    setMenu(panel);
  }
  function goTo(id: string) {
    void player.moveTo(() => selectEpisode(id));
  }
  function episodeLine(episode: (typeof episodes)[number]) {
    return t(
      `T${episode.season} · E${episode.number}`,
      `S${episode.season} · E${episode.number}`,
      `T${episode.season} · E${episode.number}`,
    );
  }

  return (
    <div
      className="relative isolate grid h-screen min-h-[21rem] grid-rows-[auto_minmax(0,1fr)_auto] supports-[height:100dvh]:h-dvh bg-black"
      data-player
      onKeyDownCapture={(event) => {
        if (
          !show &&
          ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", " "].includes(event.key)
        )
          event.preventDefault();
        interact();
      }}
      onPointerDown={interact}
    >
      <video
        className="absolute inset-0 -z-10 size-full object-contain"
        ref={video}
        playsInline
        aria-label={current ? `${title} · ${current.title}` : title}
        preload="metadata"
        {...videoEvents}
      />
      {!show ? (
        <button
          ref={wakeButton}
          type="button"
          data-focus="player-show-controls"
          className="group absolute inset-0 cursor-pointer outline-none!"
          aria-label={t(
            "Mostrar controles de reproducción",
            "Show playback controls",
            "Mostrar controles de reprodução",
          )}
          onClick={interact}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-[clamp(1rem,3.8vw,3.75rem)] bottom-5 rounded-full border border-white/25 bg-black/75 px-3 py-1.5 text-xs opacity-0 group-focus-visible:opacity-100"
          >
            OK · {t("Mostrar controles", "Show controls", "Mostrar controles")}
          </span>
        </button>
      ) : (
        <>
          <header className="relative flex min-w-0 items-start gap-3 bg-[linear-gradient(to_bottom,#090b11f5,#090b11b3_58%,transparent)] px-[clamp(1rem,3.8vw,3.75rem)] pt-[clamp(.85rem,3vh,2rem)] pb-6 sm:gap-4">
            <Button
              variant="secondary"
              data-focus="player-back"
              className={`${pill} min-w-12 px-0!`}
              onClick={exit}
              aria-label={t("Volver", "Back", "Voltar")}
              title={t("Volver", "Back", "Voltar")}
            >
              <ArrowLeft size={23} aria-hidden="true" />
            </Button>
            <div className="min-w-0">
              <p className="mb-1 flex items-center gap-2 text-xs font-semibold tracking-widest text-ui-accent uppercase">
                {series ? (
                  <Tv size={16} aria-hidden="true" />
                ) : (
                  <Film size={16} aria-hidden="true" />
                )}
                {series ? t("Serie", "Series", "Série") : t("Película", "Movie", "Filme")}
              </p>
              <h1 className="text-[clamp(1.15rem,.8rem+1.35vw,2.45rem)] leading-tight font-bold tracking-tight wrap-anywhere">
                {title}
              </h1>
              {current ? (
                <p className="mt-1 text-sm text-ui-muted wrap-anywhere">
                  <span className="mr-2 font-semibold text-ui-accent tabular-nums">
                    {episodeLine(current)}
                  </span>
                  {current.title}
                </p>
              ) : null}
            </div>
          </header>

          <div className="relative grid min-h-0 place-items-center px-4">
            {busy ? (
              <div className={feedback} data-loading role="status">
                <LoaderCircle
                  size={26}
                  className="text-ui-accent motion-safe:animate-spin"
                  aria-hidden="true"
                />
                {leaving
                  ? t("Cambiando de episodio…", "Switching episodes…", "Trocando de episódio…")
                  : t("Preparando reproducción…", "Preparing playback…", "Preparando reprodução…")}
              </div>
            ) : error ? (
              <div className={feedback}>
                <TriangleAlert size={25} className="text-brand-danger" aria-hidden="true" />
                <p role="alert">
                  {t(
                    error,
                    "Could not play this title.",
                    "Não foi possível reproduzir este título.",
                  )}
                </p>
                <Button
                  ref={retryButton}
                  data-focus="player-retry"
                  onClick={() => {
                    restoreTransport.current = true;
                    player.retry();
                  }}
                >
                  <RotateCcw size={18} aria-hidden="true" />{" "}
                  {t("Reintentar", "Retry", "Tentar novamente")}
                </Button>
              </div>
            ) : ended ? (
              <div className={feedback}>
                <h2 className="text-xl font-bold">
                  {next
                    ? t("A continuación", "Up next", "A seguir")
                    : series
                      ? t("Terminaste este episodio", "Episode finished", "Episódio concluído")
                      : t("Terminaste la película", "Movie finished", "Filme concluído")}
                </h2>
                {next ? (
                  <p className="text-sm text-ui-muted wrap-anywhere">
                    {episodeLine(next)} · {next.title}
                  </p>
                ) : null}
                {countdown !== null ? (
                  <>
                    <p className="sr-only" role="status">
                      {t(
                        "El siguiente episodio comenzará automáticamente.",
                        "The next episode will start automatically.",
                        "O próximo episódio começará automaticamente.",
                      )}
                    </p>
                    <p className="text-sm text-ui-accent tabular-nums" aria-hidden="true">
                      {t("Comienza en", "Starts in", "Começa em")} {countdown} s
                    </p>
                  </>
                ) : null}
                <div className="flex flex-wrap justify-center gap-2">
                  {previous && (
                    <Button
                      variant="secondary"
                      className="min-h-12!"
                      data-focus="player-previous"
                      onClick={() => goTo(previous.id)}
                    >
                      <SkipBack size={18} aria-hidden="true" />
                      {t("Episodio anterior", "Previous episode", "Episódio anterior")}
                    </Button>
                  )}
                  <Button
                    ref={replayButton}
                    variant={next ? "secondary" : "primary"}
                    className="min-h-12!"
                    data-focus="player-replay"
                    onClick={() => {
                      restoreTransport.current = true;
                      player.replay();
                    }}
                  >
                    <RotateCcw size={18} aria-hidden="true" />{" "}
                    {t("Ver de nuevo", "Play again", "Assistir novamente")}
                  </Button>
                  {next ? (
                    <Button
                      ref={nextButton}
                      className="min-h-12!"
                      data-focus="player-next"
                      onClick={() => goTo(next.id)}
                    >
                      <SkipForward size={18} aria-hidden="true" />{" "}
                      {t("Siguiente episodio", "Next episode", "Próximo episódio")}
                    </Button>
                  ) : null}
                </div>
                {countdown !== null ? (
                  <Button
                    variant="quiet"
                    data-focus="player-cancel-autoplay"
                    onClick={() => {
                      player.cancelAutoplay();
                      nextButton.current?.focus();
                    }}
                  >
                    {t(
                      "Cancelar reproducción automática",
                      "Cancel autoplay",
                      "Cancelar reprodução automática",
                    )}
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="grid justify-items-center gap-3">
                <div
                  className="flex flex-wrap items-center justify-center gap-[clamp(.35rem,1.15vw,1rem)]"
                  role="group"
                  aria-label={t("Reproducción", "Playback", "Reprodução")}
                >
                  {series && episodes.length > 0 && (
                    <Button
                      variant="secondary"
                      className={episodeAction}
                      data-focus="player-previous"
                      disabled={!previous}
                      onClick={() => previous && goTo(previous.id)}
                      aria-label={t("Episodio anterior", "Previous episode", "Episódio anterior")}
                      title={previous?.title}
                    >
                      <SkipBack size={21} fill="currentColor" aria-hidden="true" />
                      {t("Anterior", "Previous", "Anterior")}
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    className={jump}
                    data-focus="player-rewind"
                    disabled={!ready}
                    onClick={() => player.seekBy(-10)}
                  >
                    <RotateCcw size={21} aria-hidden="true" />{" "}
                    <span className="text-xs tabular-nums">−10 s</span>
                  </Button>
                  <Button
                    ref={playButton}
                    data-focus="player-toggle"
                    className="size-[clamp(3.6rem,7vw,4.75rem)] bg-ui-ink! bg-none! p-0! text-ui-background! shadow-xl hover:bg-white!"
                    disabled={!ready}
                    onClick={player.toggle}
                    aria-label={
                      playing
                        ? t("Pausa", "Pause", "Pausar")
                        : t("Reproducir", "Play", "Reproduzir")
                    }
                  >
                    {playing ? (
                      <Pause size={34} fill="currentColor" aria-hidden="true" />
                    ) : (
                      <Play size={34} fill="currentColor" aria-hidden="true" />
                    )}
                  </Button>
                  <Button
                    variant="secondary"
                    className={jump}
                    data-focus="player-forward"
                    disabled={!ready}
                    onClick={() => player.seekBy(10)}
                  >
                    <RotateCw size={21} aria-hidden="true" />{" "}
                    <span className="text-xs tabular-nums">+10 s</span>
                  </Button>
                  {series && episodes.length > 0 && (
                    <Button
                      variant="secondary"
                      className={episodeAction}
                      data-focus="player-next"
                      disabled={!next}
                      onClick={() => next && goTo(next.id)}
                      aria-label={t("Siguiente episodio", "Next episode", "Próximo episódio")}
                      title={next?.title}
                    >
                      <SkipForward size={21} fill="currentColor" aria-hidden="true" />
                      {t("Siguiente", "Next", "Próximo")}
                    </Button>
                  )}
                </div>
                {buffering ? (
                  <p
                    role="status"
                    className="flex items-center gap-2 rounded-full bg-black/80 px-3 py-1.5 text-xs"
                  >
                    <LoaderCircle
                      size={16}
                      className="motion-safe:animate-spin"
                      aria-hidden="true"
                    />
                    {t("Cargando vídeo…", "Buffering…", "Carregando vídeo…")}
                  </p>
                ) : null}
              </div>
            )}
          </div>

          <section
            className="relative grid gap-1 bg-[linear-gradient(to_top,#090b11f5,#090b11cc_58%,transparent)] px-[clamp(1rem,3.8vw,3.75rem)] pt-5 pb-[clamp(.85rem,3vh,2rem)]"
            aria-label={t(
              "Controles de reproducción",
              "Playback controls",
              "Controles de reprodução",
            )}
          >
            <PlayerTimeline
              position={player.position}
              duration={duration}
              disabled={!ready || ended}
              seek={player.seek}
            />
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {series && seasons?.length ? (
                <Button
                  variant="secondary"
                  className={`${pill} mr-auto`}
                  data-focus="player-episodes"
                  aria-haspopup="dialog"
                  disabled={busy}
                  onClick={() => openMenu("episodes")}
                >
                  <ListVideo size={20} aria-hidden="true" />
                  {t("Episodios", "Episodes", "Episódios")}
                  {current && (
                    <span
                      className="rounded-full border border-ui-line px-2 py-0.5 text-xs text-ui-muted tabular-nums"
                      aria-hidden="true"
                    >
                      {episodeLine(current)}
                    </span>
                  )}
                </Button>
              ) : null}
              <Button
                variant="secondary"
                className={pill}
                data-focus="player-options"
                aria-haspopup="dialog"
                disabled={!ready && (busy || player.versions.length < 2)}
                onClick={() => openMenu("options")}
              >
                <Settings2 size={19} aria-hidden="true" /> {t("Opciones", "Options", "Opções")}
              </Button>
            </div>
          </section>
        </>
      )}
      {menu === "episodes" && seasons ? (
        <PlayerPanel
          dialog={dialog}
          title={t("Episodios", "Episodes", "Episódios")}
          subtitle={current ? `${title} · ${episodeLine(current)}` : title}
          icon={ListVideo}
          docked
          close={() => setMenu(null)}
        >
          <PlayerEpisodes
            seasons={seasons}
            currentId={target.id}
            origin={api.server.url}
            disabled={busy}
            select={(id) => {
              dialog.current?.close();
              goTo(id);
            }}
          />
        </PlayerPanel>
      ) : menu === "options" ? (
        <PlayerPanel
          dialog={dialog}
          title={t("Opciones de reproducción", "Playback options", "Opções de reprodução")}
          subtitle={title}
          icon={Settings2}
          close={() => setMenu(null)}
        >
          <PlayerOptions
            versions={player.versions}
            selected={player.selected}
            rate={player.rate}
            busy={busy}
            ready={ready}
            changeRate={player.changeRate}
            selectVersion={(id) => {
              dialog.current?.close();
              if (id !== player.selected) {
                restoreTransport.current = true;
                player.changeVersion(id);
              }
            }}
          />
        </PlayerPanel>
      ) : null}
    </div>
  );
}
