import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { App as AntdApp, ConfigProvider } from 'antd';
import { buildDesign } from '../theme';
import { faviconHref } from '../brand';
import type { DesignConfig, NavMode, ResolvedBrand, ThemeMode } from '../types';

// Wraps the app in antd's ConfigProvider + <App>, owns the light / dark mode and applies
// the design: <html data-theme data-design-style data-design-variants data-nav> and the --ds-* CSS
// variables that base/styles.css and the active style's style.css read. It also sets the favicon
// to the brand logo, or to the brand mark when there is no logo.

const STORAGE_KEY = 'ui-theme-mode';
const VARS_ID = 'ds-design-vars';

type DesignValue = {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
  /** Active style id ('default' when there is no style module). */
  styleId: string;
  variants: Record<string, string>;
  brand: ResolvedBrand;
  /** Space between cards in px, for Row gutter / Flex gap. */
  gap: number;
  /** Sidebar placement from design.config.ts: 'pinned' to the screen edge, or 'floating' where the style floats it. */
  nav: NavMode;
};

const DesignContext = createContext<DesignValue | null>(null);

function readSavedMode(): ThemeMode | null {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

const systemMode = (): ThemeMode =>
  window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

let notesShown = false;

export function DesignProvider({ config, children }: { config: DesignConfig; children: ReactNode }) {
  const defaultMode = config.defaultMode ?? 'light';
  const [mode, setModeState] = useState<ThemeMode>(
    () => readSavedMode() ?? (defaultMode === 'system' ? systemMode() : defaultMode),
  );
  const built = useMemo(() => buildDesign(config, mode), [config, mode]);
  const nav: NavMode = config.nav === 'pinned' ? 'pinned' : 'floating';

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // storage unavailable: keep the choice for this visit only
    }
  }, []);
  const toggleMode = useCallback(() => setMode(mode === 'dark' ? 'light' : 'dark'), [mode, setMode]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = mode;
    root.dataset.designStyle = built.styleId;
    root.dataset.designVariants = built.variantWords;
    root.dataset.nav = nav;
    root.style.colorScheme = mode;
    // The --ds-* variables go into one <style> rule on :root (not inline on <html>), so a style's
    // own @supports / @media rules (:root[data-design-style=...]) can still override them, and a
    // style switch replaces the whole set instead of leaving old variables behind.
    let tag = document.getElementById(VARS_ID) as HTMLStyleElement | null;
    if (!tag) {
      tag = document.createElement('style');
      tag.id = VARS_ID;
      document.head.appendChild(tag);
    }
    tag.textContent = `:root{${Object.entries(built.cssVars).map(([k, v]) => `${k}:${v};`).join('')}}`;
  }, [mode, built, nav]);

  const icon = faviconHref(built.brand);
  useEffect(() => {
    let link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.type = icon.startsWith('data:image/svg') ? 'image/svg+xml' : '';
    link.href = icon;
  }, [icon]);

  useEffect(() => {
    if (notesShown || !built.brand.notes.length) return;
    notesShown = true;
    console.info('[design] brand notes:\n- ' + built.brand.notes.join('\n- '));
  }, [built.brand.notes]);

  const value = useMemo<DesignValue>(
    () => ({
      mode,
      setMode,
      toggleMode,
      styleId: built.styleId,
      variants: built.variants,
      brand: built.brand,
      gap: built.gap,
      nav,
    }),
    [mode, setMode, toggleMode, built, nav],
  );

  return (
    <DesignContext value={value}>
      <ConfigProvider theme={built.theme}>
        <AntdApp>{children}</AntdApp>
      </ConfigProvider>
    </DesignContext>
  );
}

export function useDesign(): DesignValue {
  const ctx = use(DesignContext);
  if (!ctx) throw new Error('useDesign() must be used inside <DesignProvider>');
  return ctx;
}
