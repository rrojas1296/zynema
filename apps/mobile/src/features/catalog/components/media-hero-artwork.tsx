import { View } from "react-native";
import type { MediaCard } from "../types/catalog.types";
import { CatalogImage } from "./catalog-image";

export function MediaHeroArtwork({
  media,
  width,
  height,
}: {
  media: Pick<MediaCard, "title" | "poster" | "backdrop">;
  width: number;
  height: number;
}) {
  const wide = width / height >= 1.2;
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ width }}>
      <CatalogImage
        uri={wide ? (media.backdrop ?? media.poster) : (media.poster ?? media.backdrop)}
        label={media.title}
        aspectRatio={width / height}
        className="rounded-none"
      />
    </View>
  );
}
