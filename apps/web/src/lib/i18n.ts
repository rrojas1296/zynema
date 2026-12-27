import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import es from "@/locales/es.json";
import en from "@/locales/en.json";
import pt from "@/locales/pt.json";
import { billingEs, billingEn, billingPt } from "@/features/billing/i18n";
import { billingErrors } from "@/features/billing/errors";
import { datePickerEs, datePickerEn, datePickerPt } from "@/components/shared/date-picker-i18n";

void i18next.use(initReactI18next).init({
  resources: {
    es: {
      translation: {
        ...es,
        datePicker: datePickerEs,
        billing: billingEs,
        errors: { ...es.errors, ...billingErrors.es },
      },
    },
    en: {
      translation: {
        ...en,
        datePicker: datePickerEn,
        billing: billingEn,
        errors: { ...en.errors, ...billingErrors.en },
      },
    },
    pt: {
      translation: {
        ...pt,
        datePicker: datePickerPt,
        billing: billingPt,
        errors: { ...pt.errors, ...billingErrors.pt },
      },
    },
  },
  lng: "es",
  fallbackLng: "es",
  interpolation: { escapeValue: false },
});
i18next.on("languageChanged", (locale) => {
  document.documentElement.lang = locale;
});
