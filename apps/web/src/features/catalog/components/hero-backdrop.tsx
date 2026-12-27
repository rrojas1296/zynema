import { CatalogImage } from "@/features/catalog/components/catalog-image";
import { heroImageSource } from "@/features/catalog/utils/hero-image";

export function HeroBackdrop({
  backdrop,
  poster,
}: {
  backdrop: string | null;
  poster: string | null;
}) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <CatalogImage
        key={`${backdrop}-${poster}`}
        src={heroImageSource(backdrop)}
        fallbackSrc={heroImageSource(poster)}
        eager
        className="size-full [&>svg]:hidden"
        imageClassName="object-[65%_top] sm:object-[center_25%]"
      />
      <div className="absolute inset-0 bg-linear-to-r from-background/95 via-background/45 to-background/5" />
      <div className="absolute inset-0 bg-linear-to-t from-background via-background/20 via-40% to-transparent" />
      <div className="absolute inset-0 bg-linear-to-b from-black/40 via-transparent via-30% to-transparent" />
    </div>
  );
}
