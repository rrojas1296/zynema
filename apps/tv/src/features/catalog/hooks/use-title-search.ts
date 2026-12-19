import { useEffect, useState, type FormEvent } from "react";

const SEARCH_DELAY_MS = 900;

export function useTitleSearch(term: string, page: number, allResults: boolean) {
  const [input, setInput] = useState(term);
  const [committed, setCommitted] = useState({ term, page, allResults });
  const [composing, setComposing] = useState(false);
  const cleaned = input.trim();
  useEffect(() => {
    if (composing || cleaned === committed.term) return;
    const timeout = window.setTimeout(
      () => setCommitted({ term: cleaned, page: 1, allResults: false }),
      SEARCH_DELAY_MS,
    );
    return () => window.clearTimeout(timeout);
  }, [cleaned, committed.term, composing]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!composing && cleaned !== committed.term)
      setCommitted({ term: cleaned, page: 1, allResults: false });
  }
  function append(key: string) {
    setInput((value) => (value.length + key.length <= 100 ? value + key : value));
  }
  function clear() {
    setInput("");
    setCommitted({ term: "", page: 1, allResults: false });
  }
  return {
    input,
    setInput,
    setComposing,
    committed,
    setCommitted,
    pending: composing || cleaned !== committed.term,
    submit,
    append,
    clear,
  };
}
