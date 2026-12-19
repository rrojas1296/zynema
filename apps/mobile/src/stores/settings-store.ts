import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales } from "expo-localization";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { z } from "zod";

const languageSchema = z.enum(["es", "en", "pt"]);
const preferencesSchema = z.object({
  language: languageSchema.catch("es"),
  autoplay: z.boolean().catch(true),
});
export type Language = z.infer<typeof languageSchema>;
interface SettingsState {
  theme: "dark";
  language: Language;
  autoplay: boolean;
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
      setLanguage: (language) => set({ language }),
      setAutoplay: (autoplay) => set({ autoplay }),
    }),
    {
      name: "zynema.preferences.v1",
      storage: createJSONStorage(() => AsyncStorage),
      skipHydration: true,
      partialize: ({ language, autoplay }) => ({ language, autoplay }),
      merge: (persisted, current) => {
        const parsed = preferencesSchema.safeParse(persisted);
        return parsed.success ? { ...current, ...parsed.data } : current;
      },
    },
  ),
);
