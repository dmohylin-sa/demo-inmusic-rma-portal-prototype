// The contract between the base layer, the style modules and the client brand.
// A style module (styles/<id>/style.ts) default-exports a StyleModule. The base never
// imports a style by name: design.config.ts hands the active one in, so a style folder
// can be added or deleted without touching the base or any other style.

import type { ThemeConfig } from 'antd';

export type ThemeMode = 'light' | 'dark';

/** Sidebar placement: 'pinned' to the screen edge, or 'floating' where the style floats it. */
export type NavMode = 'floating' | 'pinned';

/** One setting of a style, for example Depth: normal | less | more. */
export type VariantSetting = {
  key: string;
  label: string;
  options: readonly { value: string; label: string }[];
  /** The option used when design.config.ts does not name one. */
  default: string;
};

/**
 * Client brand input, from the client's references (site, logo, brand book).
 * Only colours, fonts, the name and the logo are taken. Shape, depth, spacing and
 * motion always come from the design style. The active style's BrandPolicy decides
 * which of these fields it accepts; a refused field is dropped and reported.
 */
export type ClientBrand = {
  name?: string;
  /** Main brand colour, hex. Becomes the accent (antd colorPrimary) when the style allows it. */
  primary?: string;
  /** Second brand colour, hex. */
  secondary?: string;
  /** More brand colours, hex, for charts and categorical tags. */
  palette?: string[];
  /** Body font family name, for example 'Inter'. */
  fontFamily?: string;
  /** Display / heading font family name. */
  headingFontFamily?: string;
  /** Logo URL, for example '/logo.svg' from public/. */
  logo?: string;
};

/** What a style lets a client brand change. */
export type BrandPolicy = {
  /** The client primary may become the accent colour. */
  primary: boolean;
  /** 'allowed': a second accent; 'charts-only': only the second chart series; 'ignored': dropped. */
  secondary: 'allowed' | 'charts-only' | 'ignored';
  /** 'allowed' or 'charts-only' (both feed the categorical series), 'ignored': the style's own palette stays. */
  palette: 'allowed' | 'charts-only' | 'ignored';
  bodyFont: boolean;
  headingFont: boolean;
  /**
   * What happens when a white label on the primary stays under 4.5:1.
   * 'keep': nothing (antd's own behaviour; the Default look).
   * 'ink-label': a light / pastel primary keeps its colour and takes a dark label; a mid-tone
   *   primary (dark label also weak, for example antd blue #1677FF) is darkened until white reads 4.5:1.
   * 'darken': always darken until white reads 4.5:1.
   */
  pastel: 'keep' | 'ink-label' | 'darken';
  /**
   * The accent must read at least this contrast against the page surface (non-text: 3).
   * The resolver darkens (light mode) a primary that is too light. 0 = no check.
   */
  minAccentContrast?: number;
};

export type ResolvedBrand = {
  name?: string;
  logo?: string;
  /** Final accent colour (antd default #1677FF when there is no client primary or the style refuses it). */
  primary: string;
  /** Label colour on a primary fill: white, or the ink for a pastel primary. */
  onPrimary: string;
  secondary?: string;
  /** Categorical series for charts and tags. */
  palette: string[];
  bodyFont?: string;
  headingFont?: string;
  /** Plain-language notes on brand inputs the style refused or changed. */
  notes: string[];
};

export type StyleFonts = { body?: string; heading?: string; mono?: string };

export type StyleContext = {
  mode: ThemeMode;
  /** Every setting of the style with its chosen option (defaults filled in). */
  variants: Record<string, string>;
  brand: ResolvedBrand;
};

export type StyleModule = {
  /** Folder name; also written to <html data-design-style>. */
  id: string;
  name: string;
  variants: readonly VariantSetting[];
  brandPolicy: BrandPolicy | ((variants: Record<string, string>) => BrandPolicy);
  /**
   * 'dark': keep the base dark header bar (header controls use the dark header theme).
   * 'surface': the style paints the header itself; header controls use the page theme.
   */
  header: 'dark' | 'surface';
  /** Font families of the style (may depend on the variants). A client font replaces one only when the policy allows it. */
  fonts?: StyleFonts | ((variants: Record<string, string>) => StyleFonts);
  /**
   * Space between cards in px when the style has no Gap setting (for example 0 for a ruled grid).
   * A Gap setting, when present, wins. Omit it to use 8.
   */
  gap?: number | ((variants: Record<string, string>) => number);
  /** The style's own categorical palette (used when the client gives none or the policy ignores it). */
  palette?: (ctx: Omit<StyleContext, 'brand'> & { primary: string }) => string[];
  /** antd theme fragment, deep-merged over the base theme. May set algorithm. */
  theme: (ctx: StyleContext) => ThemeConfig;
  /** Plain-language notes the style adds to brand.notes (for example a colour it lifted in dark mode). */
  brandNotes?: (ctx: StyleContext) => string[];
  /** Extra CSS variables (--ds-*) set on <html> for style.css. */
  cssVars?: (ctx: StyleContext) => Record<string, string>;
};

export type DesignConfig = {
  /** null = Default: the base look on Ant Design's palette, no style module. */
  style: StyleModule | null;
  /** Chosen option per setting, by setting key. Missing keys take the setting default. */
  variants?: Record<string, string>;
  brand?: ClientBrand;
  /** Mode on a first visit: 'light' (default for client demos), 'dark' or 'system'. */
  defaultMode?: ThemeMode | 'system';
  /**
   * How the sidebar sits (written to <html data-nav>). 'floating' (default): the style decides, and
   * some styles float it as a card. 'pinned': attached to the screen edge at full height, in every
   * style. A dense nav (more than 7 items, group headings or submenus) must be 'pinned' (references/ux-layout.md UX8).
   */
  nav?: NavMode;
};
