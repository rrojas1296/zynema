import { Clapperboard, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { mediaUrl } from "@/shared/http/urls";

export function Artwork({
  image,
  origin,
  className = "",
  eager = false,
  priority = false,
  fallback: Fallback = Clapperboard,
}: {
  image?: string | null;
  origin: string;
  className?: string;
  eager?: boolean;
  priority?: boolean;
  fallback?: LucideIcon;
}) {
  const src = mediaUrl(image, origin);
  const [failed, setFailed] = useState<string>();
  return (
    <span
      className={`tv-media-surface grid place-items-center overflow-hidden tv-surface-wash text-ui-muted ${className}`}
      aria-hidden="true"
    >
      {src && failed !== src ? (
        <img
          className="size-full min-h-0 object-cover"
          src={src}
          alt=""
          loading={eager || priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          onError={() => setFailed(src)}
        />
      ) : (
        <Fallback />
      )}
    </span>
  );
}
