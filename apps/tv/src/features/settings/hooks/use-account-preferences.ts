import { useCallback, useEffect, useState } from "react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { AccountPreferences } from "../types/preferences";

const path = "/account/preferences";

type Result = { value: AccountPreferences; error?: never } | { value?: never; error: true };

export function useAccountPreferences(api: AuthenticatedClient | null, accountId?: string) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    api: AuthenticatedClient;
    accountId: string;
    result: Result;
  }>();
  const result = state?.api === api && state.accountId === accountId ? state.result : undefined;

  useEffect(() => {
    if (!api || !accountId) return;
    const abort = new AbortController();
    const publish = (result: Result) => {
      if (!abort.signal.aborted) setState({ api, accountId, result });
    };
    void api.call<AccountPreferences>(path, { signal: abort.signal }).then(
      (value) => publish({ value }),
      () => publish({ error: true }),
    );
    return () => abort.abort();
  }, [api, accountId, attempt]);

  const save = useCallback(
    async (body: AccountPreferences, signal: AbortSignal) => {
      if (!api || !accountId) throw new Error("No active account");
      const value = await api.call<AccountPreferences>(path, { method: "PUT", body, signal });
      if (!signal.aborted) setState({ api, accountId, result: { value } });
      return value;
    },
    [api, accountId],
  );

  return {
    value: result?.value,
    error: result?.error,
    save,
    retry() {
      setState(undefined);
      setAttempt((current) => current + 1);
    },
  };
}
