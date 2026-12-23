import { type RefObject } from "react";
import { Brand } from "@/shared/components/brand";
import { Button } from "@/shared/components/button";
import { LoadingState } from "@/shared/components/loading-state";

export function RestoreSessionScreen({
  view,
  restore,
  restoreMessage,
  retry,
  discard,
}: {
  view: RefObject<HTMLDivElement | null>;
  restore: "loading" | "error";
  restoreMessage: string;
  retry: () => void;
  discard: () => void;
}) {
  return (
    <div
      ref={view}
      tabIndex={-1}
      data-remote-scope
      className="outline-none [&_[data-focus]:focus]:z-10  grid min-h-dvh place-items-center tv-surface-wash p-6 text-ui-ink"
    >
      <section
        className={restore === "loading"
          ? "w-full max-w-[32rem] justify-self-center"
          : "w-full max-w-[26rem] justify-self-center rounded-[1.1rem] border border-ui-line tv-surface-panel p-6 shadow-[0_1.2rem_3.2rem_#0008]"}
        aria-labelledby="restore-title"
      >
        {restore === "loading" ? (
          <LoadingState
            layout="region"
            headingId="restore-title"
            label="Restaurando sesión"
            description="Conectando con tu servidor…"
          />
        ) : (
          <>
            <Brand />
            <h1
              id="restore-title"
              className="mt-4 mb-[.66rem] text-[clamp(1.5rem,2.4vw,2.35rem)] leading-[1.13] font-semibold tracking-[-.035em]"
            >
              No pudimos restaurar tu sesión
            </h1>
            <p role="alert" className="text-[.83rem] text-ui-muted">
              {restoreMessage} Si falla la conexión, puedes reintentar sin perder la sesión
              guardada.
            </p>
            <div className="flex flex-wrap items-center gap-[.66rem] mt-4">
              <Button data-focus="restore-retry" onClick={retry}>
                Reintentar
              </Button>
              <Button variant="secondary" data-focus="restore-discard" onClick={discard}>
                Olvidar sesión
              </Button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
