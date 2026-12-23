import { useEffect, useLayoutEffect, useRef, useState } from "react";

const idleMs = 4500;

export function usePlayerChrome(playing: boolean, keepVisible: boolean) {
  const [visible, setVisible] = useState(true);
  const lastActivity = useRef(0);
  const wakeButton = useRef<HTMLButtonElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const restorePlay = useRef(false);
  const show = visible || !playing || keepVisible;

  useEffect(() => {
    if (!playing || keepVisible || !show) return;
    lastActivity.current = Date.now();
    let timer: number;
    function checkIdle() {
      const remaining = idleMs - (Date.now() - lastActivity.current);
      // Activity, not focus location, keeps the overlay awake.
      if (remaining <= 0) {
        setVisible(false);
      } else {
        timer = window.setTimeout(checkIdle, remaining > 0 ? remaining : idleMs);
      }
    }
    timer = window.setTimeout(checkIdle, idleMs);
    return () => window.clearTimeout(timer);
  }, [keepVisible, playing, show]);

  useLayoutEffect(() => {
    if (!show) wakeButton.current?.focus({ preventScroll: true });
    else if (restorePlay.current) {
      restorePlay.current = false;
      playButton.current?.focus({ preventScroll: true });
    }
  }, [show]);

  function interact() {
    lastActivity.current = Date.now();
    if (!show) restorePlay.current = true;
    // Paused/ended/loading states can temporarily show an idle overlay.
    // Interaction must wake its underlying state too, e.g. when choosing Replay.
    setVisible(true);
  }

  return { show, interact, wakeButton, playButton };
}
