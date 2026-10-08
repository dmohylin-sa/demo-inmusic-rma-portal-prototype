import { createContext, useContext, useState } from 'react';

// Per-viewer UI preferences (WBS annotations on / off). Best-effort localStorage.
const UiCtx = createContext({ showWbs: true, setShowWbs: () => {} });

function read() {
  try { return localStorage.getItem('rma-proto-show-wbs') !== '0'; } catch { return true; }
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
