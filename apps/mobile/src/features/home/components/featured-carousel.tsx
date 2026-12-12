import { useEffect, useRef, useState, type ComponentRef } from "react";
import { ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useReducedMotion } from "react-native-reanimated";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useTheme } from "@/hooks/use-theme";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import type { MediaCard } from "@/features/catalog/types/catalog.types";
import { FeaturedArtwork, FeaturedMedia } from "./featured-media";

export function FeaturedCarousel({ items }: { items: MediaCard[] }) {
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
    if (width)
      setPage(Math.max(0, Math.min(lastPage, Math.round(nativeEvent.contentOffset.x / width))));
  };
  const goTo = (index: number) => {
    if (!width || index === activePage) return;
    scroll.current?.scrollTo({
      x: width * index,
      animated: !reduceMotion && Math.abs(index - activePage) === 1,
    });
  };

  if (!media) return null;
  return (
    <View role="region" aria-label={t("featured")} className="gap-3">
      <View className="min-h-11 flex-row flex-wrap items-center justify-between gap-2">
        <View className="flex-row items-center gap-2.5">
          <View aria-hidden className="h-4 w-1 rounded-full bg-primary" />
          <Text accessibilityRole="header" className="text-xl font-bold tracking-tight">
            {t("featured")}
          </Text>
        </View>
        {items.length > 1 ? (
          <View className="flex-row items-center rounded-full border border-border bg-secondary/50">
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 rounded-full"
              accessibilityLabel={t("previousFeatured")}
              disabled={!width || activePage === 0}
              onPress={() => goTo(activePage - 1)}
            >
              <ChevronLeft size={19} color={colors.foreground} aria-hidden />
            </Button>
            <View aria-hidden className="h-4 w-px bg-border" />
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 rounded-full"
              accessibilityLabel={t("nextFeatured")}
              disabled={!width || activePage === lastPage}
              onPress={() => goTo(activePage + 1)}
            >
              <ChevronRight size={19} color={colors.foreground} aria-hidden />
            </Button>
          </View>
        ) : null}
      </View>
      <View className="overflow-hidden rounded-3xl border border-border bg-card">
        <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
          {width > 0 ? (
            <ScrollView
              ref={scroll}
              horizontal
              pagingEnabled
              scrollEnabled={items.length > 1}
              showsHorizontalScrollIndicator={false}
              onScroll={rememberPage}
              scrollEventThrottle={64}
            >
              {items.map((item) => (
                <FeaturedArtwork key={item.id} media={item} width={width} />
              ))}
            </ScrollView>
          ) : (
            <View className="aspect-[1.55] bg-secondary" />
          )}
        </View>
        <FeaturedMedia key={media.id} media={media} />
        {items.length > 1 ? (
          <View className="absolute inset-x-4 top-1 flex-row gap-1.5">
            {items.map((item, index) => {
              const selected = index === activePage;
              const position = t("featuredPosition", { current: index + 1, total: items.length });
              return (
                <Button
                  key={item.id}
                  variant="ghost"
                  size="icon"
                  className="h-11 min-w-6 flex-1 rounded-md"
                  accessibilityLabel={`${position}: ${item.title}`}
                  accessibilityState={{ selected }}
                  disabled={!width}
                  onPress={() => goTo(index)}
                >
                  <View
                    aria-hidden
                    className="h-1.5 w-full justify-center rounded-full bg-black/55 px-px"
                  >
                    <View
                      className={`rounded-full ${selected ? "h-1 bg-white" : "h-0.5 bg-white/65"}`}
                    />
                  </View>
                </Button>
              );
            })}
          </View>
        ) : null}
      </View>
      {items.length > 1 ? (
        <Text role="status" aria-live="polite" className="absolute h-px w-px opacity-0">
          {t("featuredPosition", { current: activePage + 1, total: items.length })}: {media.title}
        </Text>
      ) : null}
    </View>
  );
}
