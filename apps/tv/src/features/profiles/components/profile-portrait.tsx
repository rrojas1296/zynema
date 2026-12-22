import { useState } from "react";
import type { Profile } from "@/features/profiles/types/profile";
import { profileGradient } from "@/features/profiles/utils/profile-gradient";
import { mediaUrl } from "@/shared/http/urls";

export function ProfilePortrait({
  profile,
  origin,
  className = "",
}: {
  profile: Profile;
  origin: string;
  className?: string;
}) {
  const src = mediaUrl(profile.avatar, origin);
  const [failed, setFailed] = useState<string>();
  const initial = Array.from(profile.name.trim())[0]?.toLocaleUpperCase() || "?";
  return (
    <span
      aria-hidden="true"
      className={`relative grid place-items-center overflow-hidden font-semibold tracking-tight text-white ${className}`}
      style={{
        background: `linear-gradient(135deg, ${profileGradient(profile.id, profile.avatarGradient).join(", ")})`,
      }}
    >
      <span>{initial}</span>
      {src && failed !== src ? (
        <img
          className="absolute inset-0 size-full object-cover"
          src={src}
          alt=""
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(src)}
        />
      ) : null}
    </span>
  );
}
