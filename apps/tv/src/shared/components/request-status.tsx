import { describe } from "@/shared/http/api-error";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Notice } from "@/shared/components/notice";
import { LoadingState } from "@/shared/components/loading-state";

export function RequestStatus({
  error,
  retry,
  layout = "screen",
}: {
  error?: unknown;
  retry: () => void;
  layout?: "screen" | "region";
}) {
  const t = useCopy();
  return error ? (
    <Notice title={t("Algo salió mal", "Something went wrong", "Algo deu errado")} retry={retry}>
      {t(
        describe(error),
        "Check the connection and try again.",
        "Verifique a conexão e tente novamente.",
      )}
    </Notice>
  ) : (
    <LoadingState layout={layout} label={t("Cargando…", "Loading…", "Carregando…")} />
  );
}
