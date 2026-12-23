import type { CSSProperties, RefObject } from "react";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { stamp } from "@/features/playback/utils/player-format";
import type { SeekPreview } from "../services/seek-controller";
import "./player-timeline.css";

export function PlayerTimeline({
  position,
  duration,
  disabled,
  seek,
  preview,
  inputRef,
}: {
  position: number;
  duration: number;
  disabled: boolean;
  seek: (value: number) => void;
  preview: SeekPreview | null;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const t = useCopy();
  const current = Math.min(position, duration || 1);
  const destination = preview?.destination ?? current;
  const currentTime = stamp(current);
  const totalTime = duration ? stamp(duration) : "–:––";
  const difference = preview ? Math.round(preview.destination - preview.origin) : 0;
  return (
    <div className="grid min-w-0 gap-1 tabular-nums" data-seek-mode={preview?.mode}>
      {preview ? (
        <div className="grid justify-items-center gap-1 pb-2 text-center" aria-live="off">
          <p className="text-[clamp(1.4rem,2.8vw,2.5rem)] font-semibold">
            {preview.mode === "applying"
              ? t("Cargando", "Loading", "Carregando")
              : t("Ir a", "Go to", "Ir para")} {stamp(destination)}
          </p>
          <p className="text-base text-ui-muted">
            {difference < 0 ? "−" : "+"}{stamp(Math.abs(difference))}
          </p>
          {preview.mode === "select" ? (
            <p className="text-sm text-ui-muted sm:text-base">
              {t(
                "← → Buscar · Mantén para acelerar · OK Ir · Atrás Cancelar",
                "← → Seek · Hold to speed up · OK Go · Back Cancel",
                "← → Buscar · Segure para acelerar · OK Ir · Voltar Cancelar",
              )}
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="flex min-w-0 items-center gap-3 text-xs font-medium sm:gap-4 sm:text-sm">
        <span aria-hidden="true">{currentTime}</span>
        <div className="relative flex min-w-0 flex-1 items-center">
          <input
            ref={inputRef}
            type="range"
            className="tv-focus-passive player-timeline"
            data-focus="player-seek"
            aria-label={t("Posición de reproducción", "Playback position", "Posição de reprodução")}
            aria-valuetext={`${stamp(destination)} / ${totalTime}`}
            min={0}
            max={duration || 1}
            step={1}
            value={destination}
            disabled={disabled || !duration}
            aria-busy={preview?.mode === "applying"}
            style={{
              "--playback-progress": `${duration ? (destination / duration) * 100 : 0}%`,
            } as CSSProperties}
            onChange={(event) => seek(event.currentTarget.valueAsNumber)}
          />
          {preview ? (
            <span
              className="pointer-events-none absolute top-1/2 h-4 w-0.5 -translate-y-1/2 bg-ui-ink"
              style={{ left: `${duration ? (current / duration) * 100 : 0}%` }}
              aria-hidden="true"
            />
          ) : null}
        </div>
        <span aria-hidden="true" className="text-ui-muted">{totalTime}</span>
      </div>
    </div>
  );
}
