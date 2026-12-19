import { ScrollView, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Screen } from "@/components/shared/screen";
import { Feedback } from "@/components/shared/feedback";
import { Text } from "@/components/ui/text";
import { PreferencesForm } from "@/features/settings/components/preferences-form";
import { usePreferences } from "@/features/settings/hooks/use-preferences";
import { errorMessage } from "@/lib/utils";

export function SettingsScreen() {
  const { t } = useTranslation();
  const preferences = usePreferences();
  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-12 pt-5">
        <View className="w-full max-w-xl self-center gap-6">
          <View className="gap-2">
            <Text accessibilityRole="header" className="text-3xl font-bold">
              {t("settings.title")}
            </Text>
            <Text className="text-sm leading-6 text-muted-foreground">
              {t("settings.syncHint")}
            </Text>
          </View>
          {preferences.data ? (
            <PreferencesForm initial={preferences.data} />
          ) : preferences.isError ? (
            <Feedback
              title={t("common.error")}
              message={errorMessage(preferences.error)}
              onRetry={() => void preferences.refetch()}
            />
          ) : (
            <Feedback loading title={t("common.loading")} />
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}
