import { useEffect, useState } from "react";

export function useDebouncedSearch(value: string, scope: string) {
  const [settled, setSettled] = useState({ value: "", scope });
  useEffect(() => {
    const timer = setTimeout(() => setSettled({ value: value.trim(), scope }), 400);
    return () => clearTimeout(timer);
  }, [value, scope]);
  return {
    value: settled.scope === scope ? settled.value : "",
    ready: settled.scope === scope && settled.value === value.trim(),
  };
}
