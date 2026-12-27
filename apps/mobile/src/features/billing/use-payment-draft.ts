import { useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { uuid } from "expo";
import { parseDraft } from "./payment-utils";
import type { PaymentDraft } from "./types";

export function newDraft(): PaymentDraft {
  return {
    version: 1,
    operationId: uuid.v4(),
    planId: "",
    method: "",
    reference: "",
    paidAt: new Date().toISOString(),
    notes: "",
    evidence: null,
  };
}
export function usePaymentDraft(key: string) {
  const [generation, reload] = useState(0);
  const [state, setState] = useState<{
    key: string;
    generation: number;
    draft: PaymentDraft | null;
    error: unknown;
  } | null>(null);
  const writes = useRef(Promise.resolve());
  const belongs = state?.key === key && state.generation === generation;
  useEffect(() => {
    let current = true;
    void AsyncStorage.getItem(key)
      .then((raw) => {
        if (current)
          setState({ key, generation, draft: parseDraft(raw) ?? newDraft(), error: null });
      })
      .catch((error: unknown) => {
        if (current) setState({ key, generation, draft: null, error });
      });
    return () => {
      current = false;
    };
  }, [key, generation]);
  const update = (next: PaymentDraft) => {
    setState({ key, generation, draft: next, error: null });
    const write = writes.current
      .catch(() => undefined)
      .then(() => AsyncStorage.setItem(key, JSON.stringify(next)));
    writes.current = write;
    void write.catch((error: unknown) =>
      setState((current) =>
        current?.key === key && current.generation === generation ? { ...current, error } : current,
      ),
    );
    return write;
  };
  const clear = async () => {
    await writes.current.catch(() => undefined);
    await AsyncStorage.removeItem(key);
    setState((current) =>
      current?.key === key && current.generation === generation
        ? { key, generation, draft: newDraft(), error: null }
        : current,
    );
  };
  return {
    draft: belongs ? state.draft : null,
    error: belongs ? state.error : null,
    update,
    clear,
    flush: () => writes.current,
    retry: () => reload((g) => g + 1),
  };
}
