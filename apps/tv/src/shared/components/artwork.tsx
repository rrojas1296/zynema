import { Clapperboard } from "lucide-react";
import { useState } from "react";
import { mediaUrl } from "@/shared/http/urls";

export function Artwork({
  image,
  origin,
  className = "",
  eager = false,
}: {
  image?: string | null;
  origin: string;
  className?: string;
  eager?: boolean;
}) {
  const src = mediaUrl(image, origin);
  const [failed, setFailed] = useState<string>();
  return (
    <div
      className={`grid place-items-center overflow-hidden bg-[radial-gradient(ellipse_at_70%_10%,#4b276c,#17121f_72%)] text-[#b890d3] ${className}`}
      aria-hidden="true"
    >
      {src && failed !== src ? (
        <img
          className="size-full min-h-0 object-cover"
          src={src}
          alt=""
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailed(src)}
        />
      ) : (
        <Clapperboard />
      )}
    </div>
  );
}
