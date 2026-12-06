import { useEffect, useEffectEvent, useState } from "react";

export function useAutoplayCountdown(active: boolean, startNext: () => void) {
  const [deadline, setDeadline] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(10);
  const next = useEffectEvent(startNext);
  useEffect(() => {
    if (!active || deadline === null) return;
    const interval = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(left);
      if (!left) {
        window.clearInterval(interval);
        next();
      }
    }, 200);
    return () => window.clearInterval(interval);
  }, [active, deadline]);
  return {
    seconds,
    running: active && deadline !== null,
    begin: () => {
      setSeconds(10);
      setDeadline(Date.now() + 10_000);
    },
    cancel: () => setDeadline(null),
  };
}
