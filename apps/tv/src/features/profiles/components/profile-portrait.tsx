import type { Profile } from "@/features/profiles/types/profile";
import { Artwork } from "@/shared/components/artwork";

function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => Array.from(word)[0])
      .join("")
      .toLocaleUpperCase() || "?"
  );
}

export function ProfilePortrait({
  profile,
  origin,
  className = "",
}: {
  profile: Profile;
  origin: string;
  className?: string;
}) {
  if (profile.avatar)
    return <Artwork image={profile.avatar} origin={origin} className={className} eager />;
  let hash = 0;
  for (const char of profile.id) hash = (hash + char.charCodeAt(0)) % 4;
  return (
    <span
      aria-hidden="true"
      data-tone={hash}
      className={`grid place-items-center font-semibold tracking-tight data-[tone=0]:bg-linear-to-br data-[tone=0]:from-[#6332a2] data-[tone=0]:to-[#24113f] data-[tone=0]:text-[#f4e6ff] data-[tone=1]:bg-linear-to-br data-[tone=1]:from-[#2f6694] data-[tone=1]:to-[#172039] data-[tone=1]:text-[#e1f3ff] data-[tone=2]:bg-linear-to-br data-[tone=2]:from-[#9b4661] data-[tone=2]:to-[#35192e] data-[tone=2]:text-[#ffe7ed] data-[tone=3]:bg-linear-to-br data-[tone=3]:from-[#52776b] data-[tone=3]:to-[#172e2e] data-[tone=3]:text-[#e2fcf1] ${className}`}
    >
      <span>{initials(profile.name)}</span>
    </span>
  );
}
