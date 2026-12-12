import { View } from "react-native";
import { Skeleton } from "@/components/ui/skeleton";
import { useCatalogTranslation } from "@/features/catalog/i18n";

export function CatalogSkeleton() {
  const { t } = useCatalogTranslation();
  return (
    <View
      accessible
      accessibilityLabel={t("loading")}
      accessibilityState={{ busy: true }}
      className="gap-5 p-5"
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="gap-5"
      >
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-5/6" />
        <View className="flex-row gap-3">
          <Skeleton className="h-40 flex-1" />
          <Skeleton className="h-40 flex-1" />
          <Skeleton className="h-40 flex-1" />
        </View>
      </View>
    </View>
  );
}
