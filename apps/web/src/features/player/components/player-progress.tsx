import { useEffect, useState } from "react";
import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import {
  KEYBOARD_SEEK_SECONDS,
  seekVideoBy,
  setVideoTime,
} from "@/features/player/utils/video-dom";
import { Slider } from "@/components/ui/slider";

const events = [
  "timeupdate",
  "progress",
  "loadedmetadata",
  "durationchange",
  "seeking",
  "seeked",
  "emptied",
];

function format(value: number) {
  const seconds = Math.floor(value);
  const minutes = Math.floor(seconds / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${rest}`
    : `${minutes}:${rest}`;
}

export function PlayerProgress({ video }: { video: RefObject<HTMLVideoElement | null> }) {
  const { t } = useTranslation();
  const [state, setState] = useState({
    position: 0,
    duration: 0,
    ranges: [] as [number, number][],
  });
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const current = video.current;
    if (!current) return;
    const sync = () =>
      setState({
        position: current.currentTime,
        duration: Number.isFinite(current.duration) ? current.duration : 0,
        ranges: Array.from({ length: current.buffered.length }, (_, i) => [
          current.buffered.start(i),
          current.buffered.end(i),
        ]),
      });
    sync();
    for (const event of events) current.addEventListener(event, sync);
    return () => {
      for (const event of events) current.removeEventListener(event, sync);
    };
  }, [video]);
  const percent = (n: number) => (state.duration ? Math.min(100, (n / state.duration) * 100) : 0);
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div
        className="relative flex h-8 min-w-0 flex-1 items-center"
        onPointerLeave={() => setHover(null)}
      >
        <Slider
          trackChildren={state.ranges.map(([start, end]) => (
            <span
              key={start}
              className="pointer-events-none absolute h-full bg-muted-foreground"
              style={{
                left: `${percent(start)}%`,
                width: `${Math.max(0, percent(end) - percent(start))}%`,
              }}
            />
          ))}
          min={0}
          max={state.duration || 1}
          step={0.1}
          value={[Math.max(0, Math.min(state.position, state.duration || 1))]}
          disabled={!state.duration}
          aria-label={t("player.seek")}
          valueText={`${format(state.position)} / ${format(state.duration)}`}
          onPointerMove={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            setHover(
              Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)) * state.duration,
            );
          }}
          onKeyDown={(event) => {
            if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            // Keep pointer precision without inheriting the slider's 0.1-second keyboard step.
            event.preventDefault();
            if (video.current)
              seekVideoBy(
                video.current,
                event.key === "ArrowLeft" ? -KEYBOARD_SEEK_SECONDS : KEYBOARD_SEEK_SECONDS,
              );
          }}
          onValueChange={([position]) => {
            if (video.current && position !== undefined) setVideoTime(video.current, position);
          }}
        />
        {hover !== null ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-full rounded-sm bg-popover px-2 py-1 text-xs tabular-nums"
            style={{ left: `${Math.max(0, Math.min(91, percent(hover)))}%` }}
          >
            {format(hover)}
          </span>
        ) : null}
      </div>
      <span className="shrink-0 text-xs tabular-nums">
        {format(state.position)} / {format(state.duration)}
      </span>
    </div>
  );
}
