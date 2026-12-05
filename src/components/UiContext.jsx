import { createContext, useContext, useState } from 'react';

// Per-viewer UI preferences (WBS annotations on / off). Best-effort localStorage.
// Estimate notes are off until the presenter turns them on in the Demo menu (ux-behaviour B9).
const UiCtx = createContext({ showWbs: false, setShowWbs: () => {} });

function read() {
  try { return localStorage.getItem('rma-proto-show-wbs') === '1'; } catch { return false; }
}

export function UiProvider({ children }) {
  const [showWbs, setShow] = useState(read);
  const setShowWbs = (v) => {
    setShow(v);
    try { localStorage.setItem('rma-proto-show-wbs', v ? '1' : '0'); } catch { /* ignore */ }
  };
  return <UiCtx.Provider value={{ showWbs, setShowWbs }}>{children}</UiCtx.Provider>;
}

export const useUi = () => useContext(UiCtx);
