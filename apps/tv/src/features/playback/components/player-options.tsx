import { Check, Gauge, Monitor } from "lucide-react";
import type { Version } from "@/features/playback/types/playback";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Button } from "@/shared/components/button";

const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

export function PlayerOptions({
  versions,
  selected,
  rate,
  busy,
  ready,
  changeRate,
  selectVersion,
}: {
  versions: Version[];
  selected: string;
  rate: number;
  busy: boolean;
  ready: boolean;
  changeRate: (value: number) => void;
  selectVersion: (id: string) => void;
}) {
  const t = useCopy();
  return (
    <div className="grid gap-5">
      <section className="grid gap-3">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Gauge size={19} className="text-ui-accent" aria-hidden="true" />
          {t("Velocidad", "Speed", "Velocidade")}
        </h2>
        <div className="flex flex-wrap gap-2">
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
      </section>
      {versions.length > 1 ? (
        <section className="grid gap-3 border-t border-ui-line pt-5">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Monitor size={19} className="text-ui-accent" aria-hidden="true" />
            {t("Versiones del archivo", "File versions", "Versões do arquivo")}
          </h2>
          <div className="grid gap-2">
            {versions.map((version, index) => (
              <Button
                key={version.id}
                className="min-h-14! justify-between! rounded-xl! text-left"
                variant="secondary"
                disabled={busy}
                aria-pressed={selected === version.id}
                data-focus={`player-version:${version.id}`}
                onClick={() => selectVersion(version.id)}
              >
                <span className="grid min-w-0 gap-0.5 wrap-anywhere">
                  <span>
                    {t("Versión", "Version", "Versão")} {index + 1}
                  </span>
                  <span className="text-xs font-medium text-ui-muted">
                    {[version.height ? `${version.height}p` : "", version.codec?.toUpperCase()]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                {selected === version.id && (
                  <Check size={20} className="shrink-0 text-ui-accent" aria-hidden="true" />
                )}
              </Button>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
