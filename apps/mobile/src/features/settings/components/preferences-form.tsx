import { useState } from "react";
import { Switch, View } from "react-native";
import { Globe, Play } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { GradientPanel } from "@/components/ui/gradient-surface";
import { ChoiceGroup } from "@/features/settings/components/choice-group";
import { useSavePreferences } from "@/features/settings/hooks/use-save-preferences";
import type { Preferences } from "@/features/settings/types/preferences";
import { errorMessage } from "@/lib/utils";
import { useTheme } from "@/hooks/use-theme";

type EditablePreferences = Pick<Preferences, "locale" | "metadataLocale" | "autoplay">;
const languages = [
  { value: "es", label: "Español" },
  { value: "en", label: "English" },
  { value: "pt", label: "Português" },
] as const;

export function PreferencesForm({ initial }: { initial: Preferences }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const mutation = useSavePreferences();
  const [edits, setEdits] = useState<Partial<EditablePreferences>>({});
  const locale = edits.locale ?? initial.locale;
  const metadataLocale = edits.metadataLocale ?? initial.metadataLocale;
  const autoplay = edits.autoplay ?? initial.autoplay;
  const dirty =
    locale !== initial.locale ||
    metadataLocale !== initial.metadataLocale ||
    autoplay !== initial.autoplay;
  const pending = mutation.isPending;

  return (
    <View className="gap-5">
      <GradientPanel className="gap-5 p-4">
        <View className="flex-row items-center gap-2">
          <Globe size={20} color={colors.foreground} accessible={false} />
          <Text accessibilityRole="header" className="text-base font-bold">
            {t("settings.languages")}
          </Text>
        </View>
        <ChoiceGroup
          label={t("settings.language")}
          description={t("settings.interfaceHint")}
          value={locale}
          choices={languages}
          disabled={pending}
          onChange={(value) => setEdits((current) => ({ ...current, locale: value }))}
        />
        <View className="border-t border-border pt-4">
          <ChoiceGroup
            label={t("settings.metadata")}
            description={t("settings.metadataHint")}
            value={metadataLocale}
            choices={languages}
            disabled={pending}
            onChange={(value) => setEdits((current) => ({ ...current, metadataLocale: value }))}
          />
        </View>
      </GradientPanel>
      <GradientPanel className="gap-4 p-4">
        <View className="flex-row items-center gap-2">
          <Play size={20} color={colors.foreground} accessible={false} />
          <Text accessibilityRole="header" className="text-base font-bold">
            {t("settings.playback")}
          </Text>
        </View>
        <View className="flex-row items-center gap-3">
          <View className="flex-1 gap-1">
            <Text className="font-semibold">{t("settings.autoplay")}</Text>
            <Text className="text-sm leading-5 text-muted-foreground">
              {t("settings.autoplayHint")}
            </Text>
          </View>
          <Switch
            accessibilityLabel={t("settings.autoplay")}
            accessibilityHint={t("settings.autoplayHint")}
            disabled={pending}
            value={autoplay}
            onValueChange={(value) => setEdits((current) => ({ ...current, autoplay: value }))}
            trackColor={{ true: colors.emphasis, false: colors.input }}
            thumbColor={autoplay ? colors.primary : undefined}
          />
        </View>
      </GradientPanel>
      <View className="gap-3">
        {mutation.error ? (
          <Text accessibilityRole="alert" className="text-sm text-destructive">
            {errorMessage(mutation.error)}
          </Text>
        ) : mutation.isSuccess && !dirty ? (
          <Text accessibilityLiveRegion="polite" className="text-sm text-success">
            {t("settings.saved")}
          </Text>
        ) : null}
        <Button
          disabled={pending || !dirty}
          accessibilityState={{ busy: pending, disabled: pending || !dirty }}
          onPress={() => {
            if (pending || !dirty) return;
            // Keep the other fields intact for clients that still use them.
            mutation.mutate(
              { ...initial, locale, metadataLocale, autoplay },
              { onSuccess: () => setEdits({}) },
            );
          }}
        >
          <Text>{t(pending ? "settings.saving" : "settings.save")}</Text>
        </Button>
      </View>
    </View>
  );
}
