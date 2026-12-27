import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import es from "@/locales/es.json";
import en from "@/locales/en.json";
import pt from "@/locales/pt.json";
import { billingEs, billingEn, billingPt } from "@/features/billing/i18n";
import { billingErrors } from "@/features/billing/errors";
import {
  uploadQueueEs,
  uploadQueueEn,
  uploadQueuePt,
  uploadQueueErrors,
} from "@/features/uploads/i18n";
import { datePickerEs, datePickerEn, datePickerPt } from "@/components/shared/date-picker-i18n";

void i18next.use(initReactI18next).init({
  resources: {
    es: {
      translation: {
        ...es,
        datePicker: datePickerEs,
        billing: billingEs,
        uploadQueue: uploadQueueEs,
        errors: { ...es.errors, ...billingErrors.es, ...uploadQueueErrors.es },
      },
    },
    en: {
      translation: {
        ...en,
        datePicker: datePickerEn,
        billing: billingEn,
        uploadQueue: uploadQueueEn,
        errors: { ...en.errors, ...billingErrors.en, ...uploadQueueErrors.en },
      },
    },
    pt: {
      translation: {
        ...pt,
        datePicker: datePickerPt,
        billing: billingPt,
        uploadQueue: uploadQueuePt,
        errors: { ...pt.errors, ...billingErrors.pt, ...uploadQueueErrors.pt },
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

export default i18next;
