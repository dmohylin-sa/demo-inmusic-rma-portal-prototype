// A list's tab, search and filters survive opening a record and going Back (ux-behaviour B5).
// Kept per person for this browser tab (sessionStorage). `override` (for example a ?q= link) wins when given.
import { useEffect, useState } from 'react';
import { useStore } from './StoreContext';

export function useViewState<T>(key: string, initial: T, override: T | null = null) {
  const { me } = useStore();
  const k = `inmusic-rma-portal-v2:view:${me?.id || 'anon'}:${key}`;
  const [value, setValue] = useState<T>(() => {
    if (override !== null && override !== undefined) return override;
    try {
      const raw = sessionStorage.getItem(k);
      return raw !== null ? (JSON.parse(raw) as T) : initial;
    } catch { return initial; }
  });
  useEffect(() => { try { sessionStorage.setItem(k, JSON.stringify(value)); } catch { /* ignore */ } }, [k, value]);
  return [value, setValue] as const;
}
