import { useState } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { UserRound } from "lucide-react-native";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

const gradients = [
  ["#312e81", "#6d28d9", "#a21caf"],
  ["#0c4a6e", "#1d4ed8", "#4338ca"],
  ["#134e4a", "#0f766e", "#155e75"],
  ["#7c2d12", "#9a3412", "#9f1239"],
  ["#831843", "#9f1239", "#86198f"],
  ["#14532d", "#166534", "#3f6212"],
  ["#4c1d95", "#7e22ce", "#3730a3"],
  ["#1e3a8a", "#0369a1", "#115e59"],
] as const;

function profileGradient(seed: string) {
  let hash = 0;
  for (const character of seed)
    hash = (Math.imul(hash, 31) + (character.codePointAt(0) ?? 0)) >>> 0;
  return gradients[hash % gradients.length] ?? gradients[0];
}

export function ProfileAvatar({
  name,
  profileId,
  avatar,
  className,
}: {
  name: string;
  profileId: string;
  avatar?: string | null;
  className?: string;
}) {
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  const initial = Array.from(name.trim())[0]?.toLocaleUpperCase();
  return (
    <View
      aria-hidden
      className={cn("items-center justify-center overflow-hidden rounded-2xl", className)}
    >
      <LinearGradient
        colors={profileGradient(profileId)}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        className="absolute inset-0"
      />
      {initial ? (
        <Text className="text-4xl font-semibold text-white">{initial}</Text>
      ) : (
        <UserRound size={36} color="#fff" aria-hidden />
      )}
      {avatar && avatar !== failedAvatar ? (
        <Image
          key={avatar}
          source={{ uri: avatar }}
          className="absolute inset-0 h-full w-full"
          cachePolicy="memory-disk"
          contentFit="cover"
          onError={() => setFailedAvatar(avatar)}
        />
      ) : null}
    </View>
  );
}
