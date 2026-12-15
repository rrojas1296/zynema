import { describe } from "@/shared/http/api-error";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Notice } from "@/shared/components/notice";

export function RequestStatus({ error, retry }: { error?: unknown; retry: () => void }) {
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
    <p
      className="flex items-center gap-2 p-[1.2rem] text-ui-muted [&_span]:size-2 [&_span]:rounded-full [&_span]:bg-ui-accent"
      data-loading
      role="status"
    >
      <span /> {t("Cargando…", "Loading…", "Carregando…")}
    </p>
  );
}
