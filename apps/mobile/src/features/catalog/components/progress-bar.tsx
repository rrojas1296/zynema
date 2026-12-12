import { View } from "react-native";
import { useCatalogTranslation } from "../i18n";

export function ProgressBar({ percent }: { percent: number }) {
  const { t } = useCatalogTranslation();
  const value = Number.isFinite(percent) ? Math.round(Math.min(100, Math.max(0, percent))) : 0;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={t("progress", { percent: value })}
      accessibilityValue={{ min: 0, max: 100, now: value }}
      className="h-1.5 overflow-hidden rounded-full bg-muted"
    >
      <View className="h-full bg-primary" style={{ width: `${value}%` }} />
    </View>
  );
}
