import { ActivityIndicator, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/use-theme";

export function Feedback({
  title,
  message,
  onRetry,
  loading = false,
}: {
  title: string;
  message?: string;
  onRetry?: () => void;
  loading?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View
      className="min-h-48 items-center justify-center gap-4 px-6 py-10"
      accessibilityLiveRegion="polite"
    >
      {loading ? <ActivityIndicator color={colors.emphasis} size="large" /> : null}
      <Text className="text-center text-lg font-semibold">{title}</Text>
      {message ? <Text className="text-center text-muted-foreground">{message}</Text> : null}
      {onRetry ? (
        <Button variant="outline" onPress={onRetry}>
          <Text>{t("common.retry")}</Text>
        </Button>
      ) : null}
    </View>
  );
}
