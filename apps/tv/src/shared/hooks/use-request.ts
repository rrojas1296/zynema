import { useEffect, useState } from "react";

export function useRequest<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [result, setResult] = useState<{ value?: T; error?: unknown }>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    void load(abort.signal).then(
      (value) => {
        if (!abort.signal.aborted) setResult({ value });
      },
      (error: unknown) => {
        if (!abort.signal.aborted) setResult({ error });
      },
    );
    return () => abort.abort();
  }, [load, attempt]);
  return {
    ...result,
    retry: () => {
      setResult({});
      setAttempt((value) => value + 1);
    },
  };
}
