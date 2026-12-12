import { useEffect, useState, type PropsWithChildren } from "react";
import { AppState, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClientProvider, focusManager } from "@tanstack/react-query";
import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { vars, useColorScheme } from "nativewind";
import { I18nextProvider } from "react-i18next";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { queryClient } from "@/lib/query-client";
import { bootstrapSession, disconnectServer } from "@/lib/session";
import { useSettingsStore } from "@/stores/settings-store";
import { useTheme } from "@/hooks/use-theme";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { errorMessage } from "@/lib/utils";
import i18n from "@/i18n";
import { SessionPreferences } from "@/providers/session-preferences";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

async function initializeApplication() {
  await useSettingsStore.persist.rehydrate();
  await i18n.changeLanguage(useSettingsStore.getState().language);
  await bootstrapSession();
}

export function AppProviders({ children }: PropsWithChildren) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [recovering, setRecovering] = useState(false);
  const { theme, colors, isDark } = useTheme();
  const language = useSettingsStore((state) => state.language);
  const preference = useSettingsStore((state) => state.theme);
  const { setColorScheme } = useColorScheme();
  const initialize = () =>
    initializeApplication()
      .then(() => setReady(true))
      .catch(setError)
      .finally(() => SplashScreen.hideAsync().catch(() => undefined));
  const recover = async () => {
    setRecovering(true);
    try {
      await disconnectServer();
      setError(null);
      setReady(true);
    } catch (failure) {
      setError(failure);
    } finally {
      setRecovering(false);
    }
  };
  useEffect(() => {
    void initialize();
  }, []);
  useEffect(() => {
    void i18n.changeLanguage(language);
  }, [language]);
  useEffect(() => {
    setColorScheme(preference);
  }, [preference, setColorScheme]);
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background).catch(() => undefined);
  }, [colors.background]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) =>
      focusManager.setFocused(state === "active"),
    );
    return () => subscription.remove();
  }, []);
  const variables = Object.fromEntries(
    Object.entries(colors).map(([key, hex]) => [
      `--${key}`,
      [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16)).join(" "),
    ]),
  );
  const navigationTheme = isDark ? DarkTheme : DefaultTheme;
  return (
    <GestureHandlerRootView className="flex-1">
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <I18nextProvider i18n={i18n}>
            <ThemeProvider
              value={{
                ...navigationTheme,
                colors: {
                  ...navigationTheme.colors,
                  background: colors.background,
                  card: colors.secondary,
                  text: colors.foreground,
                  primary: colors.primary,
                  border: colors.border,
                },
              }}
            >
              <View className="flex-1 bg-background" style={vars(variables)}>
                <StatusBar style={theme === "dark" ? "light" : "dark"} />
                {ready ? (
                  <>
                    <SessionPreferences />
                    {children}
                  </>
                ) : (
                  <View className="flex-1 justify-center">
                    <Feedback
                      loading={!error || recovering}
                      title={i18n.t(error ? "common.error" : "common.loading")}
                      message={error ? errorMessage(error) : undefined}
                      onRetry={
                        error && !recovering
                          ? () => {
                              setError(null);
                              void initialize();
                            }
                          : undefined
                      }
                    />
                    {error ? (
                      <Button
                        variant="outline"
                        className="mx-6"
                        disabled={recovering}
                        onPress={() => void recover()}
                      >
                        <Text>{i18n.t("profile.switchServer")}</Text>
                      </Button>
                    ) : null}
                  </View>
                )}
              </View>
            </ThemeProvider>
          </I18nextProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
