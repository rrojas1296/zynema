import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { HeroBackdrop } from "@/features/catalog/components/hero-backdrop";
import type { MediaCard } from "@/features/catalog/types/catalog.types";
import { mediaPath } from "@/features/catalog/utils/media-links";
import { cn } from "@/lib/utils";

export function BrowseFrame({
  title,
  description,
  media,
  cinematic = false,
  children,
}: {
  title: string;
  description: string;
  media?: MediaCard;
  cinematic?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="min-w-0 pb-12">
      <header className="relative isolate overflow-hidden text-white">
        {media ? (
          <HeroBackdrop backdrop={media.backdrop} poster={media.poster} />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-linear-to-br from-primary/10 via-secondary to-background"
          />
        )}
        <div
          className={cn(
            "mx-auto flex max-w-[100rem] flex-col justify-end px-5 pt-40 pb-10 sm:px-9 sm:pb-12 lg:px-14",
            cinematic ? "min-h-[30rem] sm:min-h-[34rem] lg:min-h-[65svh]" : "min-h-80 lg:min-h-88",
          )}
        >
          <div className="max-w-2xl space-y-5">
            <p className="flex items-center gap-3 text-[10px] font-semibold tracking-[0.3em] uppercase text-white/65">
              <span aria-hidden="true" className="h-px w-8 bg-primary" />
              Zynema
            </p>
            <h1 className="text-5xl leading-none font-black tracking-tighter text-balance break-words sm:text-6xl lg:text-7xl">
              {title}
            </h1>
            <p className="max-w-lg text-base leading-relaxed text-white/70">{description}</p>
            {cinematic ? (
              <div className="min-h-22">
                {media ? (
                  <Link
                    to={mediaPath(media.type, media.id)}
                    className="group mt-2 inline-flex max-w-full items-center gap-4 rounded-sm py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="min-w-0">
                      <span className="block text-[10px] font-medium tracking-[0.18em] uppercase text-white/55">
                        {t("catalog.details")}
                      </span>
                      <span className="mt-1 block line-clamp-2 text-xl font-semibold tracking-tight text-white sm:text-2xl">
                        {media.title}
                      </span>
                    </span>
                    <span className="grid size-11 shrink-0 place-items-center rounded-full border border-white/30 bg-white/5 transition-colors group-hover:bg-white/20 motion-reduce:transition-none">
                      <ArrowUpRight aria-hidden="true" className="size-5" />
                    </span>
                  </Link>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </header>
      <div className="relative mx-auto w-full max-w-[100rem] space-y-7 px-5 sm:px-9 lg:px-14">
        {children}
      </div>
    </div>
  );
}
