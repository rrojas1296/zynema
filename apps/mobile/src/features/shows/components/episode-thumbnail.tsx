import { Clapperboard } from "lucide-react-native";
import { View } from "react-native";
import { useTheme } from "@/hooks/use-theme";
import { CatalogImage } from "@/features/catalog/components/catalog-image";
import { ProgressBar } from "@/features/catalog/components/progress-bar";

export function EpisodeThumbnail({
  uri,
  title,
  percent,
  inPlayer = false,
  className,
}: {
  uri: string | null;
  title: string;
  percent?: number;
  inPlayer?: boolean;
  className?: string;
}) {
  const { colors } = useTheme();
  return (
    <View className={className} aria-hidden importantForAccessibility="no-hide-descendants">
      <CatalogImage
        uri={uri}
        label={title}
        aspectRatio={16 / 9}
        className={inPlayer ? "rounded-lg bg-card" : "rounded-xl"}
        fallback={<Clapperboard size={20} color={colors.muted} aria-hidden />}
      />
      {percent != null ? (
        <View className="absolute inset-x-1.5 bottom-1.5">
          <ProgressBar percent={percent} />
        </View>
      ) : null}
    </View>
  );
}
