import { Film } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function CatalogImage({
  src,
  fallbackSrc,
  className = "",
  imageClassName = "",
  eager = false,
}: {
  src: string | null;
  fallbackSrc?: string | null;
  className?: string;
  imageClassName?: string;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const source = [src, fallbackSrc].find((url) => url && !failed.includes(url));
  return (
    <div className={cn("relative grid overflow-hidden place-items-center bg-secondary", className)}>
      <Film aria-hidden="true" className="size-8 text-muted-foreground/60" />
      {source ? (
        <img
          src={source}
          alt=""
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : "auto"}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed((urls) => [...urls, source])}
          className={cn("absolute inset-0 size-full object-cover", imageClassName)}
        />
      ) : null}
    </div>
  );
}
