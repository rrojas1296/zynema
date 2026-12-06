import { useFetchPreferences } from "@/features/account/hooks/use-account";
import type { Locale } from "@/features/catalog/types/catalog.types";

export function useMetadataLocale(): Locale {
  return useFetchPreferences().data?.data.metadataLocale ?? "es";
}
