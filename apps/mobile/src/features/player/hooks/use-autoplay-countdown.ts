import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";

export function useAutoplayCountdown(
  ended: boolean,
  enabled: boolean,
  cycle: string,
  next: () => void,
) {
  const [tick, setTick] = useState<{ cycle: string; seconds: number } | null>(null);
  const [cancelledCycle, setCancelledCycle] = useState<string | null>(null);
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  const [focused, setFocused] = useState(true);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const callback = useEffectEvent(next);
  const cancel = useEffectEvent(() => setCancelledCycle(cycle));
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
        setFocused(false);
      };
    }, []),
  );
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      setForeground(state === "active");
      if (state !== "active") cancel();
    });
    return () => subscription.remove();
  }, []);
  const running = ended && enabled && cancelledCycle !== cycle && foreground && focused;
  useEffect(() => {
    if (!running) return;
    const deadline = Date.now() + 10_000;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setTick({ cycle, seconds: left });
      if (!left) {
        clearInterval(timer);
        setCancelledCycle(cycle);
        callback();
      }
    }, 250);
    timerRef.current = timer;
    return () => {
      clearInterval(timer);
      if (timerRef.current === timer) timerRef.current = null;
    };
  }, [running, cycle]);
  return {
    seconds: running ? (tick?.cycle === cycle ? tick.seconds : 10) : null,
    cancel: () => setCancelledCycle(cycle),
  };
}
