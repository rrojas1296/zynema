import type { CSSProperties } from "react";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { stamp } from "@/features/playback/utils/player-format";
import "./player-timeline.css";

export function PlayerTimeline({
  position,
  duration,
  disabled,
  seek,
}: {
  position: number;
  duration: number;
  disabled: boolean;
  seek: (value: number) => void;
}) {
  const t = useCopy();
  const current = Math.min(position, duration || 1);
  const currentTime = stamp(current);
  const totalTime = duration ? stamp(duration) : "–:––";
  return (
    <div className="flex min-w-0 items-center gap-3 text-xs font-medium tabular-nums sm:gap-4 sm:text-sm">
      <span aria-hidden="true">{currentTime}</span>
      <input
        type="range"
        className="player-timeline"
        data-focus="player-seek"
        aria-label={t("Posición de reproducción", "Playback position", "Posição de reprodução")}
        aria-valuetext={`${currentTime} / ${totalTime}`}
        min={0}
        max={duration || 1}
        step={1}
        value={current}
        disabled={disabled || !duration}
        style={
          {
            "--playback-progress": `${duration ? (current / duration) * 100 : 0}%`,
          } as CSSProperties
        }
        onChange={(event) => seek(event.currentTarget.valueAsNumber)}
      />
      <span aria-hidden="true" className="text-ui-muted">
        {totalTime}
      </span>
    </div>
  );
}
