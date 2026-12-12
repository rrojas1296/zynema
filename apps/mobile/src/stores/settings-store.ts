import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales } from "expo-localization";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { z } from "zod";

const languageSchema = z.enum(["es", "en", "pt"]);
const preferencesSchema = z.object({
  theme: z.enum(["dark", "light", "system"]).catch("dark"),
  language: languageSchema.catch("es"),
  autoplay: z.boolean().catch(true),
});
export type Language = z.infer<typeof languageSchema>;
export type ThemePreference = "dark" | "light" | "system";
interface SettingsState {
  theme: ThemePreference;
  language: Language;
  autoplay: boolean;
  setTheme: (theme: ThemePreference) => void;
  setLanguage: (language: Language) => void;
  setAutoplay: (autoplay: boolean) => void;
}
const detected = languageSchema.safeParse(getLocales()[0]?.languageCode);
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      theme: "dark",
      language: detected.success ? detected.data : "en",
      autoplay: true,
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
      setAutoplay: (autoplay) => set({ autoplay }),
    }),
    {
      name: "zynema.preferences.v1",
      storage: createJSONStorage(() => AsyncStorage),
      skipHydration: true,
      partialize: ({ theme, language, autoplay }) => ({ theme, language, autoplay }),
      merge: (persisted, current) => {
        const parsed = preferencesSchema.safeParse(persisted);
        return parsed.success ? { ...current, ...parsed.data } : current;
      },
    },
  ),
);
