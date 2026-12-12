import { useState } from "react";
import { Switch, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { ChoiceGroup } from "@/features/settings/components/choice-group";
import { useSavePreferences } from "@/features/settings/hooks/use-save-preferences";
import type { Preferences } from "@/features/settings/types/preferences";
import { errorMessage } from "@/lib/utils";
import { useTheme } from "@/hooks/use-theme";

export function PreferencesForm({ initial }: { initial: Preferences }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [draft, setDraft] = useState(initial);
  const mutation = useSavePreferences();
  const languages = (["es", "en", "pt"] as const).map((value) => ({
    value,
    label: t(`settings.${value}`),
  }));
  const update = <K extends keyof Preferences>(key: K, value: Preferences[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  return (
    <View className="gap-7">
      <Text className="text-xl font-bold">{t("settings.serverPreferences")}</Text>
      <Text className="text-sm leading-6 text-muted-foreground">{t("settings.syncHint")}</Text>
      <ChoiceGroup
        label={t("settings.language")}
        value={draft.locale}
        choices={languages}
        onChange={(value) => update("locale", value)}
      />
      <ChoiceGroup
        label={t("settings.metadata")}
        value={draft.metadataLocale}
        choices={languages}
        onChange={(value) => update("metadataLocale", value)}
      />
      <ChoiceGroup
        label={t("settings.audio")}
        value={draft.audio}
        choices={languages}
        onChange={(value) => update("audio", value)}
      />
      <ChoiceGroup
        label={t("settings.subtitles")}
        value={draft.subtitles}
        choices={[{ value: "off", label: t("settings.off") }, ...languages]}
        onChange={(value) => update("subtitles", value)}
      />
      <ChoiceGroup
        label={t("settings.quality")}
        value={draft.quality}
        choices={(["auto", "720", "1080", "2160"] as const).map((value) => ({
          value,
          label: value === "auto" ? t("settings.auto") : `${value}p`,
        }))}
        onChange={(value) => update("quality", value)}
      />
      <Text className="text-sm text-muted-foreground">{t("settings.qualityHint")}</Text>
      <View className="flex-row items-center gap-4">
        <View className="flex-1 gap-1">
          <Text className="font-semibold">{t("settings.autoplay")}</Text>
          <Text className="text-sm text-muted-foreground">{t("settings.autoplayHint")}</Text>
        </View>
        <Switch
          accessibilityLabel={t("settings.autoplay")}
          value={draft.autoplay}
          onValueChange={(value) => update("autoplay", value)}
          trackColor={{ true: colors.primary, false: colors.input }}
        />
      </View>
      {mutation.error ? (
        <Text accessibilityRole="alert" className="text-destructive">
          {errorMessage(mutation.error)}
        </Text>
      ) : null}
      {mutation.isSuccess ? (
        <Text accessibilityLiveRegion="polite" className="text-success">
          {t("settings.saved")}
        </Text>
      ) : null}
      <Button disabled={mutation.isPending} onPress={() => mutation.mutate(draft)}>
        <Text>{t(mutation.isPending ? "common.loading" : "common.save")}</Text>
      </Button>
    </View>
  );
}
