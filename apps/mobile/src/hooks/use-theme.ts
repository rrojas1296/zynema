import { useColorScheme } from "react-native";
import { useSettingsStore } from "@/stores/settings-store";
import { palettes } from "@/constants/design-tokens";

export function useTheme() {
  const preference = useSettingsStore((state) => state.theme);
  const system = useColorScheme();
  const theme = preference === "system" ? (system === "light" ? "light" : "dark") : preference;
  return { theme, isDark: theme === "dark", colors: palettes[theme] };
}
