import { Feedback } from "@/components/shared/feedback";
import { useCatalogTranslation } from "../i18n";
import { CatalogSkeleton } from "./catalog-skeleton";

export function CatalogStatus({
  loading,
  error,
  retry,
  empty = false,
  enabled = true,
}: {
  loading?: boolean;
  error?: unknown;
  retry?: () => void;
  empty?: boolean;
  enabled?: boolean;
}) {
  const { t } = useCatalogTranslation();
  if (!enabled) return <Feedback title={t("profile")} />;
  if (error) return <Feedback title={t("error")} onRetry={retry} />;
  if (loading) return <CatalogSkeleton />;
  if (empty) return <Feedback title={t("empty")} />;
  return null;
}
