import { useEffect, useMemo, useRef, useState } from "react";
import type { TvSessionClient } from "@/features/auth/services/tv-session-client";
import {
  advanceSubscription,
  hasSubscriptionAccess,
  nextSubscriptionUpdate,
  parseSubscription,
  subscriptionPath,
  type Subscription,
} from "./subscription";

type Snapshot = { value?: Subscription; checking: boolean; error: boolean };
const initial: Snapshot = { checking: true, error: false };

export function useSubscription(
  api: TvSessionClient | null,
  accountId: string | undefined,
  resetViewer: () => void,
) {
  const scope = useMemo(() => ({ api, accountId }), [api, accountId]);
  const [result, setResult] = useState<{ scope: typeof scope; snapshot: Snapshot }>();
  const refreshRef = useRef<() => void>(null);

  useEffect(() => {
    if (!scope.api || !scope.accountId) return;
    const client = scope.api;
    let snapshot = initial;
    let pending: AbortController | undefined;
    let timer: number | undefined;
    let disposed = false;

    function publish(next: Snapshot) {
      // Don't resume playback from a stale route after renewal.
      if (hasSubscriptionAccess(snapshot.value) && !hasSubscriptionAccess(next.value)) resetViewer();
      snapshot = next;
      setResult({ scope, snapshot });
    }

    function accept(value: Subscription) {
      window.clearTimeout(timer);
      const received = performance.now();
      publish({ value, checking: false, error: false });
      function schedule() {
        const elapsed = performance.now() - received;
        const current = advanceSubscription(value, elapsed);
        if (current !== snapshot.value) publish({ ...snapshot, value: current });
        const delay = nextSubscriptionUpdate(value, elapsed);
        if (delay !== undefined) timer = window.setTimeout(schedule, delay);
        else if (value.status === "active") refresh();
      }
      if (value.status === "active") schedule();
    }

    function refresh() {
      if (disposed || pending) return;
      const request = new AbortController();
      pending = request;
      publish({ ...snapshot, checking: true, error: false });
      void client
        .call<unknown>(subscriptionPath, { signal: request.signal })
        .then(parseSubscription)
        .then(
          (value) => {
            if (request.signal.aborted) return;
            pending = undefined;
            accept(value);
          },
          () => {
            if (request.signal.aborted) return;
            pending = undefined;
            publish({ ...snapshot, checking: false, error: true });
          },
        );
    }

    // Content requests can be rejected between subscription checks. Keep the session so it can renew.
    const unsubscribe = client.subscribeRestricted((value) => {
      pending?.abort();
      pending = undefined;
      accept(value);
    });
    function resume() {
      if (document.visibilityState === "visible") refresh();
    }
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("pageshow", resume);
    refreshRef.current = refresh;
    refresh();
    return () => {
      disposed = true;
      pending?.abort();
      window.clearTimeout(timer);
      unsubscribe();
      refreshRef.current = null;
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("pageshow", resume);
    };
  }, [scope, resetViewer]);

  const snapshot = result?.scope === scope ? result.snapshot : initial;
  return { ...snapshot, refresh: () => refreshRef.current?.() };
}
