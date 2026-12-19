import { router } from "expo-router";
import { Search } from "lucide-react-native";
import { View } from "react-native";
import { Button } from "@/components/ui/button";
import { ZynemaBrand } from "@/components/shared/zynema-brand";
import { Text } from "@/components/ui/text";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import { useTheme } from "@/hooks/use-theme";

export function HomeMasthead({
  title,
  showSearch = true,
}: {
  title?: string;
  showSearch?: boolean;
}) {
  const { t } = useCatalogTranslation();
  const { colors } = useTheme();
  return (
    <View
      className="w-full max-w-3xl flex-row items-center justify-between gap-3 self-center px-4 py-2"
      pointerEvents="box-none"
    >
      <View className="flex-1 flex-row items-center gap-2.5" pointerEvents="none">
        {title ? (
          <>
            <ZynemaBrand variant="mark" width={36} decorative />
            <Text
              accessibilityRole="header"
              className="shrink text-2xl font-extrabold tracking-tight"
            >
              {title}
            </Text>
          </>
        ) : (
          <ZynemaBrand width={154} heading />
        )}
      </View>
      {showSearch ? (
        <Button
          variant="outline"
          size="icon"
          className="rounded-full bg-background/80"
          accessibilityLabel={t("search")}
          onPress={() => router.navigate("/(tabs)/search")}
        >
          <Search size={22} color={colors.foreground} aria-hidden />
        </Button>
      ) : null}
    </View>
  );
}
