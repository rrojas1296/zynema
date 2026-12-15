import { createContext, useContext } from "react";
import type { Locale } from "../types/preferences";

export const LocalesContext = createContext<{ locale: Locale; metadataLocale: Locale }>({
  locale: "es",
  metadataLocale: "es",
});

export function useLocales() {
  return useContext(LocalesContext);
}

export function useCopy() {
  const { locale } = useLocales();
  return (es: string, en: string, pt: string) => ({ es, en, pt })[locale];
}
