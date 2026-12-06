import {
  ListVideo,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

interface Props {
  enabled: boolean;
  paused: boolean;
  muted: boolean;
  volume: number;
  fullscreen: boolean;
  pip: boolean;
  series: boolean;
  previous?: () => void;
  next?: () => void;
  toggleEpisodes: () => void;
  toggle: () => void;
  seek: (delta: number) => void;
  mute: () => void;
  changeVolume: (volume: number) => void;
  toggleFullscreen: () => void;
  togglePip: () => void;
}

export function PlayerControls(props: Props) {
  const { t } = useTranslation();
  const actions = [
    ...(props.series ? [{ key: "previous", Icon: SkipBack, run: props.previous }] : []),
    { key: props.paused ? "play" : "pause", Icon: props.paused ? Play : Pause, run: props.toggle },
    ...(props.series ? [{ key: "next", Icon: SkipForward, run: props.next }] : []),
    { key: "backTen", Icon: RotateCcw, run: () => props.seek(-10) },
    { key: "forwardTen", Icon: RotateCw, run: () => props.seek(10) },
    {
      key: props.muted ? "unmute" : "mute",
      Icon: props.muted ? VolumeX : Volume2,
      run: props.mute,
    },
  ];
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <div className="flex flex-wrap items-center gap-1">
        {actions.map(({ key, Icon, run }) => (
          <Button
            key={key}
            variant="ghost"
            size="icon"
            type="button"
            disabled={!props.enabled || !run}
            aria-label={t(`player.${key}`)}
            title={t(`player.${key}`)}
            onClick={run}
          >
            <Icon aria-hidden="true" />
          </Button>
        ))}
        <Slider
          min={0}
          max={1}
          step={0.05}
          value={[props.muted ? 0 : props.volume]}
          aria-label={t("player.volume")}
          valueText={`${Math.round((props.muted ? 0 : props.volume) * 100)}%`}
          title={t("player.volume")}
          disabled={!props.enabled}
          className="w-14 sm:w-20"
          onValueChange={([volume]) => {
            if (volume !== undefined) props.changeVolume(volume);
          }}
        />
      </div>
      <div className="flex items-center gap-1">
        {props.series ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("catalog.episodes")}
            title={t("catalog.episodes")}
            onClick={props.toggleEpisodes}
          >
            <ListVideo aria-hidden="true" />
          </Button>
        ) : null}
        {props.pip ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={!props.enabled}
            aria-label={t("player.pip")}
            title={t("player.pip")}
            onClick={props.togglePip}
          >
            <PictureInPicture aria-hidden="true" />
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t(props.fullscreen ? "player.exitFullscreen" : "player.fullscreen")}
          title={t(props.fullscreen ? "player.exitFullscreen" : "player.fullscreen")}
          onClick={props.toggleFullscreen}
        >
          {props.fullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
        </Button>
      </div>
    </div>
  );
}
