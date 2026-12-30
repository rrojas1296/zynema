import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Film,
  Gauge,
  ListVideo,
  Pause,
  Play,
  RotateCcw,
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
import { usePlayerSeek } from "@/features/playback/hooks/use-player-seek";
import { Button } from "@/shared/components/button";
import { LoadingState } from "@/shared/components/loading-state";
import { PlayerEpisodes } from "./player-episodes";
import { PlayerOptions } from "./player-options";
import { PlayerPanel } from "./player-panel";
import { PlayerTimeline } from "./player-timeline";

const pill = "tv-player-control min-h-12!";
const episodeAction = `${pill} min-w-[6.5rem] gap-2! px-3!`;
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
  const timeline = useRef<HTMLInputElement>(null);
  const { preview, controller: seeker } = usePlayerSeek({
    enabled: ready && !ended && menu === null,
    source: player.selected,
    session: player.sessionKey,
    pause: player.pauseForSeek,
    restore: player.restoreAfterSeek,
    apply: player.applySeek,
  });
  const { show, interact, wakeButton, playButton } = usePlayerChrome(
    playing,
    busy || buffering || ended || Boolean(error) || menu !== null || preview !== null,
  );
  useLayoutEffect(() => {
    if (preview?.mode === "select") timeline.current?.focus({ preventScroll: true });
  }, [preview?.mode]);

  function seekContext() {
    return {
      position: video.current?.currentTime ?? player.position,
      duration,
      playing: video.current ? !video.current.paused : playing,
    };
  }
  function quickSeek(offset: number) {
    if (ready && !ended && !menu) seeker.quick(offset, seekContext());
  }
  const nextButton = useRef<HTMLButtonElement>(null);
  const replayButton = useRef<HTMLButtonElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  const restoreTransport = useRef(false);

  useLayoutEffect(() => {
    if (ended && !menu && !busy && document.activeElement === document.body) {
      (next ? nextButton.current : replayButton.current)?.focus();
    }
  }, [busy, ended, menu, next]);
  useLayoutEffect(() => {
    if (busy || ended || !show || !restoreTransport.current) return;
    const target = error ? retryButton.current : ready ? playButton.current : null;
    if (target) {
      restoreTransport.current = false;
      target.focus();
    }
  }, [busy, ended, error, playButton, ready, show]);

  function openMenu(panel: NonNullable<typeof menu>) {
    if (preview?.mode === "applying") return;
    seeker.cancel();
    player.cancelAutoplay();
    setMenu(panel);
  }
  function goTo(id: string) {
    seeker.reset();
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
        const key = event.key;
        const code = event.keyCode;
        const back = key === "Escape" || key === "BrowserBack" || code === 10009 || code === 461;
        const horizontal = key === "ArrowLeft" || key === "ArrowRight";
        const rewind = key === "MediaRewind" || code === 412;
        const forward = key === "MediaFastForward" || code === 417;
        const confirm =
          key === "Enter" ||
          key === " " ||
          key === "MediaPlayPause" ||
          key === "MediaPlay" ||
          code === 10252 ||
          code === 415;
        interact();
        if (menu) return;
        if (preview?.mode === "applying" && (back || horizontal || confirm)) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        if (back && preview) {
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat) seeker.cancel();
          return;
        }
        if (preview?.mode === "select" && confirm) {
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat) void seeker.confirm();
          return;
        }
        if (ready && !ended && (rewind || forward)) {
          event.preventDefault();
          event.stopPropagation();
          quickSeek(rewind ? -10 : 10);
          return;
        }
        if (
          ready &&
          !ended &&
          horizontal &&
          (!show || preview?.mode === "select" || event.target === timeline.current)
        ) {
          event.preventDefault();
          event.stopPropagation();
          seeker.step(key === "ArrowLeft" ? -1 : 1, event.repeat, seekContext());
          return;
        }
        if (preview?.mode === "select" && (key === "ArrowUp" || key === "ArrowDown"))
          seeker.cancel();
        if (
          !show &&
          ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", " "].includes(key)
        )
          event.preventDefault();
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
          className="tv-focus-passive group absolute inset-0 cursor-pointer outline-none!"
          aria-label={t(
            "Mostrar controles de reproducción",
            "Show playback controls",
            "Mostrar controles de reprodução",
          )}
          onClick={interact}
        />
      ) : (
        <>
          <header className="relative flex min-w-0 items-start gap-3 bg-[linear-gradient(to_bottom,#090b11f5,#090b11b3_58%,transparent)] px-[clamp(1rem,3.8vw,3.75rem)] pt-[clamp(.85rem,3vh,2rem)] pb-6 sm:gap-4">
            <Button
              variant="secondary"
              data-focus="player-back"
              className={`${pill} min-w-12 px-0!`}
              onClick={() => {
                if (!preview) exit();
                else seeker.cancel();
              }}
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
              <LoadingState
                label={
                  leaving
                    ? t("Cambiando de episodio…", "Switching episodes…", "Trocando de episódio…")
                    : t("Preparando reproducción…", "Preparing playback…", "Preparando reprodução…")
                }
              />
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
                  <Button
                    ref={playButton}
                    data-focus="player-toggle"
                    className="tv-focus-solid size-[clamp(3.6rem,7vw,4.75rem)] bg-ui-ink! bg-none! p-0! text-ui-background! shadow-xl"
                    disabled={!ready}
                    onClick={() => {
                      if (preview?.mode === "select") void seeker.confirm();
                      else if (preview?.mode !== "applying") player.toggle();
                    }}
                    aria-label={
                      preview?.mode === "select"
                        ? t("Confirmar salto", "Confirm seek", "Confirmar salto")
                        : playing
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
                </div>
                {buffering ? (
                  <div className="rounded-full bg-black/80 px-3">
                    <LoadingState
                      layout="inline"
                      label={t("Cargando vídeo…", "Buffering…", "Carregando vídeo…")}
                    />
                  </div>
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
              preview={preview}
              inputRef={timeline}
              seek={(destination) => {
                const context = seekContext();
                seeker.select(context, destination - (preview?.destination ?? context.position));
              }}
            />
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pt-1 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
              <div className="min-w-0">
                {series && seasons?.length ? (
                  <Button
                    variant="secondary"
                    className={`${pill} max-w-full`}
                    data-focus="player-episodes"
                    aria-haspopup="dialog"
                    disabled={busy}
                    onClick={() => openMenu("episodes")}
                  >
                    <ListVideo size={20} className="shrink-0" aria-hidden="true" />
                    {t("Episodios", "Episodes", "Episódios")}
                    {current && (
                      <span
                        className="hidden text-xs text-ui-muted tabular-nums min-[1100px]:inline"
                        aria-hidden="true"
                      >
                        {episodeLine(current)}
                      </span>
                    )}
                  </Button>
                ) : null}
              </div>
              {series && episodes.length > 0 && (
                <div
                  className="col-span-2 row-start-2 flex justify-center gap-2 sm:col-span-1 sm:col-start-2 sm:row-start-1"
                  role="group"
                  aria-label={t(
                    "Navegación de episodios",
                    "Episode navigation",
                    "Navegação de episódios",
                  )}
                >
                  <Button
                    variant="secondary"
                    className={episodeAction}
                    data-focus="player-previous"
                    disabled={!ready || !previous}
                    onClick={() => previous && goTo(previous.id)}
                    aria-label={t("Episodio anterior", "Previous episode", "Episódio anterior")}
                    title={previous?.title}
                  >
                    <SkipBack size={21} fill="currentColor" aria-hidden="true" />
                    {t("Anterior", "Previous", "Anterior")}
                  </Button>
                  <Button
                    ref={nextButton}
                    variant="secondary"
                    className={episodeAction}
                    data-focus="player-next"
                    disabled={!ready || !next}
                    onClick={() => next && goTo(next.id)}
                    aria-label={t("Siguiente episodio", "Next episode", "Próximo episódio")}
                    title={next?.title}
                  >
                    <SkipForward size={21} fill="currentColor" aria-hidden="true" />
                    {t("Siguiente", "Next", "Próximo")}
                  </Button>
                </div>
              )}
              <Button
                variant="secondary"
                className={`${pill} col-start-2 row-start-1 size-12! justify-self-end px-0! sm:col-start-3`}
                data-focus="player-options"
                aria-label={t(
                  "Velocidad de reproducción",
                  "Playback speed",
                  "Velocidade de reprodução",
                )}
                title={t("Velocidad de reproducción", "Playback speed", "Velocidade de reprodução")}
                aria-haspopup="dialog"
                disabled={!ready}
                onClick={() => openMenu("options")}
              >
                <Gauge size={22} aria-hidden="true" />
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
          title={t("Velocidad de reproducción", "Playback speed", "Velocidade de reprodução")}
          subtitle={title}
          icon={Gauge}
          close={() => setMenu(null)}
        >
          <PlayerOptions rate={player.rate} ready={ready} changeRate={player.changeRate} />
        </PlayerPanel>
      ) : null}
    </div>
  );
}
