import { ArrowLeft } from "lucide-react-native";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/use-theme";

export function BackButton() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      accessibilityLabel={t("common.back")}
      onPress={() => {
        if (router.canGoBack()) router.back();
        else router.replace("/(tabs)/home");
      }}
    >
      <ArrowLeft size={24} color={colors.foreground} />
    </Button>
  );
}
