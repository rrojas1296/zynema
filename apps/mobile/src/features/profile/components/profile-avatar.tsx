import { useState } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { UserRound } from "lucide-react-native";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

import { profileGradient } from "@/features/profile/utils/profile-gradient";

export function ProfileAvatar({
  name,
  profileId,
  avatar,
  avatarGradient,
  className,
}: {
  name: string;
  profileId: string;
  avatar?: string | null;
  avatarGradient?: readonly string[] | null;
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
        colors={profileGradient(profileId, avatarGradient)}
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
