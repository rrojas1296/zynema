import { useCopy } from "@/features/settings/hooks/use-locales";
import { Button } from "@/shared/components/button";

const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

export function PlayerOptions({
  rate,
  ready,
  changeRate,
}: {
  rate: number;
  ready: boolean;
  changeRate: (value: number) => void;
}) {
  const t = useCopy();
  return (
    <div
      className="flex flex-wrap gap-2"
      role="group"
      aria-label={t("Velocidad", "Speed", "Velocidade")}
    >
      {speeds.map((speed) => (
        <Button
          key={speed}
          variant="secondary"
          className="min-h-12! min-w-[3.5rem] px-2.5! tabular-nums aria-pressed:font-bold!"
          aria-pressed={rate === speed}
          disabled={!ready}
          data-focus={`player-speed:${speed}`}
          onClick={() => changeRate(speed)}
        >
          {speed}×
        </Button>
      ))}
    </div>
  );
}
