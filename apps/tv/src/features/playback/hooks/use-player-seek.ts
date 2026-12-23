import { useLayoutEffect, useState } from "react";
import { SeekController, type SeekPreview } from "../services/seek-controller";

export function usePlayerSeek({
  enabled,
  source,
  session,
  pause,
  restore,
  apply,
}: {
  enabled: boolean;
  source: string;
  session: object | null;
  pause: () => void;
  restore: (playing: boolean) => void;
  apply: (position: number, resume: boolean | null, valid: () => boolean) => Promise<void>;
}) {
  const [preview, setPreview] = useState<SeekPreview | null>(null);
  const [controller] = useState(() => new SeekController({
    preview: setPreview,
    pause,
    restore,
    apply,
  }));

  useLayoutEffect(() => {
    controller.updateActions({ preview: setPreview, pause, restore, apply });
  }, [controller, pause, restore, apply]);

  useLayoutEffect(() => {
    if (!enabled) controller.reset();
    return () => controller.reset();
  }, [controller, enabled, source, session]);

  useLayoutEffect(() => {
    function suspend() {
      if (!controller.cancel()) controller.reset();
      controller.release();
    }
    function visibility() {
      if (document.hidden) suspend();
    }
    function release() {
      controller.release();
    }
    window.addEventListener("blur", suspend);
    window.addEventListener("keyup", release);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("blur", suspend);
      window.removeEventListener("keyup", release);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [controller]);

  return { preview, controller };
}
