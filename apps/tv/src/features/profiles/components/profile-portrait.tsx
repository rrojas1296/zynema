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
      className={`grid place-items-center bg-ui-control font-semibold tracking-tight text-ui-ink data-[tone=0]:bg-[linear-gradient(140deg,#384453,#131d2e)] data-[tone=1]:bg-[linear-gradient(140deg,#43464d,#17191e)] data-[tone=2]:bg-[linear-gradient(140deg,#463d43,#1c181e)] data-[tone=3]:bg-[linear-gradient(140deg,#364543,#141e20)] ${className}`}
    >
      <span>{initials(profile.name)}</span>
    </span>
  );
}
