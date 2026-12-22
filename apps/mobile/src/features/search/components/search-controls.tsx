import { Film, Heart, Search, X } from "lucide-react-native";
import { Platform, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { GradientPanel } from "@/components/ui/gradient-surface";
import { useCatalogTranslation } from "@/features/catalog/i18n";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

const scopes = [
  { favoritesOnly: false, label: "all", icon: Film },
  { favoritesOnly: true, label: "favoritesOnly", icon: Heart },
] as const;

export function SearchControls({
  text,
  onChangeText,
  favoritesOnly,
  onChangeScope,
}: {
  text: string;
  onChangeText: (text: string) => void;
  favoritesOnly: boolean;
  onChangeScope: (favoritesOnly: boolean) => void;
}) {
  const { t } = useCatalogTranslation();
  const { colors } = useTheme();
  return (
    <View className="gap-3">
      <View accessibilityRole="search" className="relative justify-center">
        <Input
          accessibilityLabel={t("query")}
          placeholder={t("searchPlaceholder")}
          className={cn("min-h-14 pl-14 focus:border-emphasis", text && "pr-14")}
          value={text}
          maxLength={120}
          onChangeText={onChangeText}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          returnKeyType="search"
        />
        <View pointerEvents="none" className="absolute inset-y-0 left-2.5 justify-center">
          <View className="h-9 w-9 items-center justify-center rounded-full">
            <Search size={19} color={colors.foreground} aria-hidden />
          </View>
        </View>
        {text ? (
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-1 rounded-full"
            accessibilityLabel={t("clearSearch")}
            onPress={() => onChangeText("")}
          >
            <View className="h-7 w-7 items-center justify-center rounded-full bg-card">
              <X size={16} color={colors.foreground} aria-hidden />
            </View>
          </Button>
        ) : null}
      </View>
      <GradientPanel
        radius={24}
        role="group"
        accessibilityLabel={t("searchScope")}
        className="flex-row flex-wrap items-stretch gap-1 p-1"
      >
        {scopes.map(({ favoritesOnly: option, label, icon: Icon }) => {
          const selected = option === favoritesOnly;
          return (
            <Button
              key={label}
              className="min-h-12 min-w-0 grow basis-36 gap-2 rounded-full px-3"
              size="sm"
              variant={selected ? "default" : "ghost"}
              {...(Platform.OS === "web"
                ? { "aria-pressed": selected }
                : { accessibilityState: { selected } })}
              onPress={() => onChangeScope(option)}
            >
              <Icon
                size={17}
                color={selected ? "#fff" : colors.muted}
                fill={selected && option ? "#fff" : "none"}
                aria-hidden
              />
              <Text className="shrink text-center text-sm font-semibold">{t(label)}</Text>
            </Button>
          );
        })}
      </GradientPanel>
    </View>
  );
}
