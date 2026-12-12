import { useCallback, useEffect, useRef, useState } from "react";
import { clearSearchHistory, loadSearchHistory, rememberSearch } from "../services/search-history";

export function useSearchHistory(serverId: string, profileId: string) {
  const key =
    serverId && profileId
      ? `zynema:catalog:history:${encodeURIComponent(JSON.stringify([serverId, profileId]))}`
      : "";
  const active = useRef(key);
  const [state, setState] = useState<{ key: string; items: string[]; error: boolean }>({
    key: "",
    items: [],
    error: false,
  });
  useEffect(() => {
    let cancelled = false;
    active.current = key;
    if (key)
      void loadSearchHistory(key)
        .then((items) => {
          if (!cancelled) setState({ key, items, error: false });
        })
        .catch(() => {
          if (!cancelled) setState({ key, items: [], error: true });
        });
    return () => {
      cancelled = true;
      if (active.current === key) active.current = "";
    };
  }, [key]);
  const update = useCallback(
    (operation: Promise<string[]>) => {
      void operation
        .then((items) => {
          if (active.current === key) setState({ key, items, error: false });
        })
        .catch(() => {
          if (active.current === key)
            setState((previous) => ({
              key,
              items: previous.key === key ? previous.items : [],
              error: true,
            }));
        });
    },
    [key],
  );
  const remember = useCallback(
    (value: string) => {
      if (key && value.trim()) update(rememberSearch(key, value));
    },
    [key, update],
  );
  const clear = useCallback(() => {
    if (key) update(clearSearchHistory(key));
  }, [key, update]);
  return {
    items: state.key === key ? state.items : [],
    error: state.key === key && state.error,
    remember,
    clear,
  };
}
