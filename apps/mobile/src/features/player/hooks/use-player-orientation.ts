import { useCallback, useRef, useState } from "react";
import { Platform } from "react-native";
import { useFocusEffect } from "expo-router";
import * as Orientation from "expo-screen-orientation";

export function usePlayerOrientation() {
  const [fullscreen, setFullscreen] = useState(false);
  const [orientationError, setOrientationError] = useState(false);
  const change = useRef<(value: boolean) => void>(() => undefined);
  useFocusEffect(
    useCallback(() => {
      setFullscreen(false);
      let alive = true;
      let original: Orientation.PlatformOrientationInfo | undefined;
      let queue: Promise<void> =
        Platform.OS === "web"
          ? Promise.resolve()
          : Orientation.getPlatformOrientationLockAsync()
              .then((value) => {
                original = value;
                if (alive) return Orientation.lockAsync(Orientation.OrientationLock.PORTRAIT_UP);
              })
              .catch(() => undefined);
      const restore = async () => {
        if (Platform.OS === "web") return;
        if (original) await Orientation.lockPlatformAsync(original);
        else await Orientation.unlockAsync();
      };
      change.current = (value) => {
        setFullscreen(value);
        setOrientationError(false);
        queue = queue
          .then(async () => {
            if (!alive || Platform.OS === "web") return;
            if (value) await Orientation.lockAsync(Orientation.OrientationLock.LANDSCAPE);
            else await Orientation.lockAsync(Orientation.OrientationLock.PORTRAIT_UP);
          })
          .catch(() => {
            if (alive) setOrientationError(true);
          });
      };
      return () => {
        alive = false;
        change.current = () => undefined;
        // Restore after any in-flight lock; never let a late landscape request win.
        void queue.then(restore).catch(() => undefined);
      };
    }, []),
  );
  const setMode = useCallback((value: boolean) => change.current(value), []);
  return { fullscreen, orientationError, setFullscreen: setMode };
}
