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
        <h3 className="text-sm font-semibold text-ui-muted">
          {t("Velocidad", "Speed", "Velocidade")}
        </h3>
        <div className="flex flex-wrap gap-2">
          {speeds.map((speed) => (
            <Button
              key={speed}
              variant="secondary"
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
          <h3 className="text-sm font-semibold text-ui-muted">
            {t("Versiones del archivo", "File versions", "Versões do arquivo")}
          </h3>
          <div className="grid gap-2">
            {versions.map((version, index) => (
              <Button
                key={version.id}
                className="justify-start!"
                variant="secondary"
                disabled={busy}
                aria-pressed={selected === version.id}
                data-focus={`player-version:${version.id}`}
                onClick={() => selectVersion(version.id)}
              >
                {t("Versión", "Version", "Versão")} {index + 1}
                {version.height ? ` · ${version.height}p` : ""}
                {version.codec ? ` · ${version.codec.toUpperCase()}` : ""}
              </Button>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
