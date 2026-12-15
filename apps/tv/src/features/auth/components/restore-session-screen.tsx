import { type RefObject } from "react";
import { Brand } from "@/shared/components/brand";
import { Button } from "@/shared/components/button";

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
      className="outline-none [&_[data-focus]:focus]:z-10 [&_[data-focus]:focus]:outline-3 [&_[data-focus]:focus]:outline-offset-4 [&_[data-focus]:focus]:outline-focus grid min-h-dvh place-items-center bg-ui-background p-6 text-ui-ink"
    >
      <section
        className="w-full max-w-[26rem] justify-self-center rounded-[1.1rem] border border-[#493752] bg-[#130f19] p-6 shadow-[0_1.2rem_3.2rem_#0008]"
        aria-labelledby="restore-title"
      >
        <Brand />
        <h1
          id="restore-title"
          className="mt-1 mb-[.66rem] text-[clamp(1.5rem,2.4vw,2.35rem)] leading-[1.13] font-semibold tracking-[-.048em] mt-4"
        >
          {restore === "loading" ? "Restaurando sesión" : "No pudimos restaurar tu sesión"}
        </h1>
        {restore === "loading" ? (
          <p role="status" className="text-[.83rem] text-[#bcb3c7]">
            Conectando con tu servidor…
          </p>
        ) : (
          <>
            <p role="alert" className="text-[.83rem] text-[#bcb3c7]">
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
