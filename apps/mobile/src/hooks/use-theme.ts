import { useSettingsStore } from "@/stores/settings-store";
import { palettes } from "@/constants/design-tokens";

export function useTheme() {
  const theme = useSettingsStore((state) => state.theme);
  return { theme, isDark: true, colors: palettes[theme] };
}
