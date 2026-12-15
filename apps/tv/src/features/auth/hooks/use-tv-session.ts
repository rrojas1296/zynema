import { useCallback, useEffect, useState } from "react";
import { describe } from "@/shared/http/api-error";
import type { Server } from "@/features/server/types/server";
import { forgetTvSession, restoreTvSession } from "../services/restore-tv-session";
import { TvSessionClient } from "../services/tv-session-client";
import type { Account } from "../types/session";

export function useTvSession(resetViewer: () => void) {
  const [server, setServer] = useState<Server | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [client, setClient] = useState<TvSessionClient | null>(null);
  const [warning, setWarning] = useState("");
  const [restore, setRestore] = useState<"loading" | "error" | "ready">("loading");
  const [attempt, setAttempt] = useState(0);
  const [restoreMessage, setRestoreMessage] = useState("");

  const applyAccount = useCallback(
    (next: Account | null) => {
      setAccount(next);
      if (!next || next.mustChangePassword) resetViewer();
    },
    [resetViewer],
  );

  useEffect(() => {
    const abort = new AbortController();
    void restoreTvSession(applyAccount, abort.signal)
      .then((restored) => {
        if (abort.signal.aborted) return;
        if (restored) {
          setServer(restored.server);
          setClient(restored.client);
        }
        setRestore("ready");
      })
      .catch((error: unknown) => {
        if (abort.signal.aborted) return;
        setRestoreMessage(describe(error));
        setRestore("error");
      });
    return () => abort.abort();
  }, [applyAccount, attempt]);

  function retryRestore() {
    setRestore("loading");
    setAttempt((value) => value + 1);
  }
  async function discardRestore() {
    try {
      await forgetTvSession();
      setRestore("ready");
    } catch {
      setRestoreMessage("No se pudo eliminar la sesión guardada en el dispositivo.");
    }
  }
  function connect(next: Server) {
    setWarning("");
    setServer(next);
  }
  async function login(email: string, password: string, remember: boolean, signal: AbortSignal) {
    if (!server) return;
    const next = new TvSessionClient(server, applyAccount);
    setClient(next);
    await next.login(email, password, remember, signal);
  }
  const disconnect = useCallback(() => {
    client?.close();
    setServer(null);
    setClient(null);
    setWarning("");
    applyAccount(null);
  }, [client, applyAccount]);
  const logout = useCallback(async () => {
    try {
      await client?.logout();
    } catch {
      setWarning(
        "No se pudo completar el cierre de sesión. Comprueba la conexión o revoca el acceso del televisor desde Zynema Web.",
      );
    }
  }, [client]);

  return {
    server,
    account,
    client,
    warning,
    restore,
    restoreMessage,
    retryRestore,
    discardRestore,
    connect,
    login,
    disconnect,
    logout,
  };
}
