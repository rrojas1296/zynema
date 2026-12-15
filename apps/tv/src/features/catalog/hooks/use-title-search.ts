import { useEffect, useState, type FormEvent } from "react";

export function useTitleSearch(term: string, page: number) {
  const [input, setInput] = useState(term);
  const [committed, setCommitted] = useState({ term, page });
  const [composing, setComposing] = useState(false);
  const cleaned = input.trim();
  useEffect(() => {
    if (composing || cleaned === committed.term) return;
    const timeout = window.setTimeout(() => setCommitted({ term: cleaned, page: 1 }), 350);
    return () => window.clearTimeout(timeout);
  }, [cleaned, committed.term, composing]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!composing && cleaned !== committed.term) setCommitted({ term: cleaned, page: 1 });
  }
  function append(key: string) {
    setInput((value) => (value.length + key.length <= 100 ? value + key : value));
  }
  function clear() {
    setInput("");
    setCommitted({ term: "", page: 1 });
  }
  return { input, setInput, setComposing, committed, setCommitted, submit, append, clear };
}
