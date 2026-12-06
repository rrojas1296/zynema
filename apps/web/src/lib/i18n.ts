import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import es from "@/locales/es.json";
import en from "@/locales/en.json";
import pt from "@/locales/pt.json";

void i18next.use(initReactI18next).init({
  resources: { es: { translation: es }, en: { translation: en }, pt: { translation: pt } },
  lng: "es",
  fallbackLng: "es",
  interpolation: { escapeValue: false },
});
i18next.on("languageChanged", (locale) => {
  document.documentElement.lang = locale;
});
