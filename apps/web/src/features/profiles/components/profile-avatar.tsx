import { useState } from "react";
import { UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

// Dark stops keep the white initial legible across the entire gradient.
const PROFILE_GRADIENTS = [
  "linear-gradient(135deg, #312e81, #6d28d9, #a21caf)",
  "linear-gradient(135deg, #0c4a6e, #1d4ed8, #4338ca)",
  "linear-gradient(135deg, #134e4a, #0f766e, #155e75)",
  "linear-gradient(135deg, #7c2d12, #9a3412, #9f1239)",
  "linear-gradient(135deg, #831843, #9f1239, #86198f)",
  "linear-gradient(135deg, #14532d, #166534, #3f6212)",
  "linear-gradient(135deg, #4c1d95, #7e22ce, #3730a3)",
  "linear-gradient(135deg, #1e3a8a, #0369a1, #115e59)",
] as const;

function profileGradient(seed: string): string {
  let hash = 0;
  for (const character of seed) hash = (Math.imul(hash, 31) + character.codePointAt(0)!) >>> 0;
  return PROFILE_GRADIENTS[hash % PROFILE_GRADIENTS.length]!;
}

interface Props {
  profileId: string;
  name: string;
  avatar?: string | null;
  className?: string;
  label?: string;
}

export function ProfileAvatar({ profileId, name, avatar, className, label }: Props) {
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  const initial = Array.from(name.trim())[0]?.toLocaleUpperCase();

  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        "relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg font-semibold text-white select-none",
        className,
      )}
      style={{ background: profileGradient(profileId) }}
    >
      {initial || <UserRound aria-hidden="true" className="size-1/2" />}
      {avatar && avatar !== failedAvatar ? (
        <img
          key={avatar}
          src={avatar}
          alt=""
          className="absolute inset-0 size-full object-cover"
          referrerPolicy="no-referrer"
          onError={() => setFailedAvatar(avatar)}
        />
      ) : null}
    </span>
  );
}
