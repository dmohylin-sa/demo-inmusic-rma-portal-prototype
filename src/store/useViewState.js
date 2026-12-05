// A list's tab, search and filters survive a visit to a detail page and Back
// (skill references/ux-behaviour.md B5, B12). Kept per person for this browser tab (sessionStorage).
// `override` (for example a ?q= link) wins over the kept value when it is given.
import { useEffect, useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';

export function useViewState(key, initial, override = null) {
  const { me } = useStore();
  const k = `rma-proto-view:${me?.id || 'anon'}:${key}`;
  const [value, setValue] = useState(() => {
    if (override !== null && override !== undefined) return override;
    try {
      const raw = sessionStorage.getItem(k);
      return raw !== null ? JSON.parse(raw) : initial;
    } catch { return initial; }
  });
  useEffect(() => {
    try { sessionStorage.setItem(k, JSON.stringify(value)); } catch { /* storage unavailable */ }
  }, [k, value]);
  return [value, setValue];
}
