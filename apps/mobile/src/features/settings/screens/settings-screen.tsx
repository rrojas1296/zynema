import { ScrollView, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Screen } from "@/components/shared/screen";
import { Feedback } from "@/components/shared/feedback";
import { Text } from "@/components/ui/text";
import { ChoiceGroup } from "@/features/settings/components/choice-group";
import { PreferencesForm } from "@/features/settings/components/preferences-form";
import { usePreferences } from "@/features/settings/hooks/use-preferences";
import { useSettingsStore } from "@/stores/settings-store";
import { errorMessage } from "@/lib/utils";

export function SettingsScreen() {
  const { t } = useTranslation();
  const settings = useSettingsStore();
  const preferences = usePreferences();
  return (
    <Screen>
      <ScrollView contentContainerClassName="gap-8 px-5 pb-12 pt-5">
        <Text accessibilityRole="header" className="text-3xl font-bold">
          {t("settings.title")}
        </Text>
        <View className="gap-3">
          <ChoiceGroup
            label={t("settings.appearance")}
            value={settings.theme}
            choices={(["dark", "light", "system"] as const).map((value) => ({
              value,
              label: t(`settings.${value}`),
            }))}
            onChange={settings.setTheme}
          />
          <Text className="text-sm text-muted-foreground">{t("settings.localPreferences")}</Text>
        </View>
        {preferences.isPending ? (
          <Feedback loading title={t("common.loading")} />
        ) : preferences.error ? (
          <Feedback
            title={t("common.error")}
            message={errorMessage(preferences.error)}
            onRetry={() => void preferences.refetch()}
          />
        ) : (
          <PreferencesForm initial={preferences.data} />
        )}
      </ScrollView>
    </Screen>
  );
}
