import { Image } from "expo-image";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { SurfaceGradient } from "@/components/ui/gradient-surface";
import { cn } from "@/lib/utils";
import { useCatalogTranslation } from "../i18n";

export function CatalogImage({
  uri,
  label,
  aspectRatio = 2 / 3,
  className,
  fallback,
}: {
  uri: string | null;
  label: string;
  aspectRatio?: number;
  className?: string;
  fallback?: ReactNode;
}) {
  const { t } = useCatalogTranslation();
  const [failedUri, setFailedUri] = useState<string | null>(null);
  return (
    <View
      className={cn("overflow-hidden rounded-lg bg-muted", className)}
      style={{ width: "100%", aspectRatio }}
    >
      {uri && uri !== failedUri ? (
        <Image
          source={{ uri }}
          recyclingKey={uri}
          accessibilityLabel={label}
          contentFit="cover"
          cachePolicy="memory-disk"
          onError={() => setFailedUri(uri)}
          style={{ width: "100%", height: "100%" }}
        />
      ) : (
        <View className="flex-1 items-center justify-center p-2">
          <SurfaceGradient />
          {fallback ?? (
            <Text className="text-center text-xs text-muted-foreground">{t("noImage")}</Text>
          )}
        </View>
      )}
    </View>
  );
}
