import { useState } from "react";
import { UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

import { profileGradient } from "@/features/profiles/utils/profile-gradient";

interface Props {
  profileId: string;
  name: string;
  avatar?: string | null;
  avatarGradient?: readonly string[] | null;
  className?: string;
  label?: string;
}

export function ProfileAvatar({
  profileId,
  name,
  avatar,
  avatarGradient,
  className,
  label,
}: Props) {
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
      style={{
        background: `linear-gradient(135deg, ${profileGradient(profileId, avatarGradient).join(", ")})`,
      }}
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
