// Viewer preferences: the delivery scope shown (header switch) and the presenter panel. Kept in localStorage.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Phase, Scope } from '../data/types';

interface UiValue {
  scope: Scope;
  setScope: (s: Scope) => void;
  /** True when something of this phase is part of what the demo shows now. Future items are never "in". */
  inScope: (phase: Phase) => boolean;
  presenter: boolean;
  setPresenter: (on: boolean) => void;
}

const UiCtx = createContext<UiValue | null>(null);
const read = <T extends string>(k: string, fallback: T): T => { try { return (localStorage.getItem(k) as T) || fallback; } catch { return fallback; } };

export function UiProvider({ children }: { children: ReactNode }) {
  const [scope, setScope] = useState<Scope>(() => read<Scope>('inmusic-rma-portal-v2:scope', 'mvp'));
  const [presenter, setPresenter] = useState(false);
  useEffect(() => { try { localStorage.setItem('inmusic-rma-portal-v2:scope', scope); } catch { /* ignore */ } }, [scope]);
  const inScope = (phase: Phase) => phase === 'MVP' || (phase === 'Phase 2' && scope === 'p2');
  return <UiCtx.Provider value={{ scope, setScope, inScope, presenter, setPresenter }}>{children}</UiCtx.Provider>;
}

export function useUi() {
  const v = useContext(UiCtx);
  if (!v) throw new Error('useUi must be used inside UiProvider');
  return v;
}
