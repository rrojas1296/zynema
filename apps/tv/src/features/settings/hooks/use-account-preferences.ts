import { useEffect, useRef, useState } from "react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import {
  editablePreferenceKeys,
  type AccountPreferences,
  type EditablePreferences,
} from "../types/preferences";

const path = "/account/preferences";
export type PreferenceSaveStatus = "idle" | "saving" | "saved" | "error";
type Pending = Partial<EditablePreferences>;
type Snapshot =
  | {
      value: AccountPreferences;
      draft: EditablePreferences;
      status: PreferenceSaveStatus;
      error?: never;
    }
  | { value?: never; draft?: never; status?: never; error: true };

type PreferenceSession = {
  change: (patch: Pending) => void;
  retrySave: () => void;
};

function openPreferences(
  api: AuthenticatedClient,
  signal: AbortSignal,
  publish: (snapshot: Snapshot) => void,
): PreferenceSession {
  let value: AccountPreferences | undefined;
  let pending: Pending = {};
  let saving = false;

  function update(status: PreferenceSaveStatus) {
    if (value && !signal.aborted) publish({ value, draft: { ...value, ...pending }, status });
  }

  function prunePending(committed: AccountPreferences) {
    for (const key of editablePreferenceKeys) {
      if (pending[key] === committed[key]) delete pending[key];
    }
  }

  async function flush() {
    if (!value || saving || signal.aborted || !Object.keys(pending).length) return;
    saving = true;
    update("saving");
    // A single writer preserves edit order. Only editable fields can be changed by TV.
    try {
      while (!signal.aborted && Object.keys(pending).length) {
        const sent = pending;
        value = await api.call<AccountPreferences>(path, {
          method: "PUT",
          body: { ...value, ...sent },
          signal,
        });
        pending = { ...pending };
        for (const key of editablePreferenceKeys) {
          if (pending[key] === sent[key]) delete pending[key];
        }
        prunePending(value);
        update(Object.keys(pending).length ? "saving" : "saved");
      }
    } catch {
      update("error");
    } finally {
      saving = false;
    }
  }

  void api.call<AccountPreferences>(path, { signal }).then(
    (response) => {
      value = response;
      update("idle");
    },
    () => {
      if (!signal.aborted) publish({ error: true });
    },
  );

  return {
    change(patch) {
      if (!value || signal.aborted) return;
      pending = { ...pending, ...patch };
      if (saving) {
        update("saving");
      } else {
        prunePending(value);
        if (Object.keys(pending).length) void flush();
        else update("idle");
      }
    },
    retrySave() {
      void flush();
    },
  };
}

export function useAccountPreferences(api: AuthenticatedClient | null, accountId?: string, enabled = true) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    api: AuthenticatedClient;
    accountId: string;
    snapshot: Snapshot;
  }>();
  const session = useRef<PreferenceSession>(null);
  const result = state?.api === api && state.accountId === accountId ? state.snapshot : undefined;

  useEffect(() => {
    if (!api || !accountId || !enabled) return;
    const abort = new AbortController();
    session.current = openPreferences(api, abort.signal, (snapshot) =>
      setState({ api, accountId, snapshot }),
    );
    return () => {
      session.current = null;
      abort.abort();
    };
  }, [api, accountId, attempt, enabled]);

  return {
    value: result?.value,
    draft: result?.draft,
    status: result?.status ?? "idle",
    error: result?.error,
    change(patch: Pending) {
      session.current?.change(patch);
    },
    retrySave() {
      session.current?.retrySave();
    },
    retry() {
      setState(undefined);
      setAttempt((current) => current + 1);
    },
  };
}
