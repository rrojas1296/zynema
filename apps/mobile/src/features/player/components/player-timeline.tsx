import Slider from "@react-native-community/slider";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/text";
import { palettes } from "@/constants/design-tokens";
import { formatTime } from "../utils/playback";

const thumbSize = 20;
const styles = StyleSheet.create({
  slider: { width: "100%", height: 48 },
  track: {
    position: "absolute",
    left: thumbSize / 2,
    right: thumbSize / 2,
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    backgroundColor: "#555",
  },
  segment: { position: "absolute", top: 0, bottom: 0 },
});

type TimelineProps = {
  label: string;
  position: number;
  playbackPosition: number;
  duration: number;
  buffered: number;
  disabled: boolean;
  onSlidingStart: (value: number) => void;
  onValueChange: (value: number) => void;
  onSlidingComplete: (value: number) => void;
};

export function PlayerTimeline({
  label,
  position,
  playbackPosition,
  duration,
  buffered,
  disabled,
  ...events
}: TimelineProps) {
  const maximum = duration || 1;
  const value = Math.min(position, maximum);
  const played = duration ? (Math.min(playbackPosition, duration) / duration) * 100 : 0;
  // Expo reports the end near the playhead, not all ranges like the web video element.
  const bufferedEnd = duration ? (Math.min(buffered, duration) / duration) * 100 : 0;
  const time = `${formatTime(value)} / ${formatTime(duration)}`;

  return (
    <View className="flex-row items-center gap-2">
      <View className="min-w-0 flex-1 justify-center">
        <View pointerEvents="none" aria-hidden style={styles.track}>
          {bufferedEnd > played ? (
            <View
              testID="player-buffered-segment"
              style={[
                styles.segment,
                {
                  left: `${played}%`,
                  width: `${bufferedEnd - played}%`,
                  backgroundColor: "#a3a3a3",
                },
              ]}
            />
          ) : null}
          <View
            style={[
              styles.segment,
              { left: 0, width: `${played}%`, backgroundColor: palettes.dark.emphasis },
            ]}
          />
        </View>
        <Slider
          style={styles.slider}
          minimumValue={0}
          maximumValue={maximum}
          value={value}
          disabled={disabled || !duration}
          step={0.1}
          minimumTrackTintColor="transparent"
          maximumTrackTintColor="transparent"
          thumbTintColor="#fafafa"
          thumbSize={thumbSize}
          accessibilityLabel={label}
          accessibilityValue={{ min: 0, max: maximum, now: value, text: time }}
          {...events}
        />
      </View>
      <Text className="text-xs tabular-nums text-white">{time}</Text>
    </View>
  );
}
