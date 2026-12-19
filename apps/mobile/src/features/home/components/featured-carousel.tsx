import { useEffect, useRef, useState, type ComponentRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useTheme } from "@/hooks/use-theme";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import { MediaHero } from "@/features/catalog/components/media-hero";
import { MediaHeroArtwork } from "@/features/catalog/components/media-hero-artwork";
import type { MediaCard } from "@/features/catalog/types/catalog.types";
import { FeaturedMedia } from "./featured-media";
import { HomeMasthead } from "./home-masthead";

export function FeaturedCarousel({
  items,
  title,
  label,
  compact = false,
}: {
  items: readonly MediaCard[];
  title?: string;
  label?: string;
  compact?: boolean;
}) {
  const { t } = useCatalogTranslation();
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const previousWidth = useRef(0);
  const [page, setPage] = useState(0);
  const [width, setWidth] = useState(0);
  const lastPage = items.length - 1;
  const activePage = Math.min(page, lastPage);
  const media = items[activePage];

  useEffect(() => {
    if (previousWidth.current === width) return;
    previousWidth.current = width;
    if (width && activePage > 0)
      scroll.current?.scrollTo({ x: width * activePage, animated: false });
  }, [width, activePage]);

  const rememberPage = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const pageWidth = nativeEvent.layoutMeasurement.width;
    if (pageWidth)
      setPage(Math.max(0, Math.min(lastPage, Math.round(nativeEvent.contentOffset.x / pageWidth))));
  };
  const goTo = (index: number) => {
    if (!width || index === activePage) return;
    scroll.current?.scrollTo({ x: width * index, animated: !reduceMotion });
    if (reduceMotion) setPage(index);
  };

  if (!media) return null;
  return (
    <MediaHero
      label={label ?? t("featured")}
      compact={compact}
      header={<HomeMasthead title={title} />}
      renderArtwork={(size) => (
        <ScrollView
          ref={scroll}
          className="absolute inset-0"
          horizontal
          pagingEnabled
          scrollEnabled={items.length > 1}
          showsHorizontalScrollIndicator={false}
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustContentInsets={false}
          onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
          onScroll={rememberPage}
          scrollEventThrottle={64}
        >
          {items.map((item) => (
            <MediaHeroArtwork key={item.id} media={item} {...size} />
          ))}
        </ScrollView>
      )}
    >
      <FeaturedMedia key={media.id} media={media} label={label} />
      {items.length > 1 ? (
        <View className="mt-1 flex-row items-center justify-between" pointerEvents="box-none">
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full"
            accessibilityLabel={t("previousFeatured")}
            disabled={!width || activePage === 0}
            onPress={() => goTo(activePage - 1)}
          >
            <ChevronLeft size={19} color={colors.foreground} aria-hidden />
          </Button>
          <View aria-hidden className="flex-row flex-wrap justify-center gap-1.5">
            {items.map(({ id }, index) => (
              <View
                key={id}
                className={
                  index === activePage
                    ? "h-1.5 w-5 rounded-full bg-emphasis"
                    : "h-1.5 w-1.5 rounded-full bg-muted-foreground/40"
                }
              />
            ))}
          </View>
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full"
            accessibilityLabel={t("nextFeatured")}
            disabled={!width || activePage === lastPage}
            onPress={() => goTo(activePage + 1)}
          >
            <ChevronRight size={19} color={colors.foreground} aria-hidden />
          </Button>
          <Text role="status" aria-live="polite" className="absolute h-px w-px opacity-0">
            {t("featuredPosition", { current: activePage + 1, total: items.length })}: {media.title}
          </Text>
        </View>
      ) : null}
    </MediaHero>
  );
}
