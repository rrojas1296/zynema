import { useEffect } from "react";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(0.55);
  useEffect(() => {
    if (!reducedMotion) opacity.value = withRepeat(withTiming(0.9, { duration: 900 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [opacity, reducedMotion]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View className={cn("rounded-xl bg-input", className)} style={style} />;
}
