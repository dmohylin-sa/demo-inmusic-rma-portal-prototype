// Builds the app's antd theme in three layers:
//   1. base  - Ant Design's default palette + the modern house polish (the "Default" look)
//   2. style - the active design style module (styles/<id>/style.ts), deep-merged over the base
//   3. brand - the client's colours and fonts, filtered by the style's BrandPolicy (brand.ts)
// Nothing here names a style: the active one comes in through DesignConfig.

import { theme as antdTheme, type ThemeConfig } from 'antd';
import type { DesignConfig, ResolvedBrand, StyleContext, StyleModule, ThemeMode } from './types';
import { resolveBrand } from './brand';
import { gapOf, radiusOf, radiusVars } from './scales';
import { ensureContrast } from './color';

/** Near-black header bar of the base look, the same in both modes. */
export const HEADER_BG = '#16171A';

export const BASE_FONT =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
export const BASE_MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

/** The bundled "<Family> Variable" first, then "<Family>": a locally installed copy never replaces it. */
export function fontStack(family: string | undefined, fallback = BASE_FONT): string {
  if (!family) return fallback;
  const name = family.replace(/\s+variable$/i, '');
  return `"${name} Variable", "${name}", ${fallback}`;
}

/** Every setting of the style with a valid option; unknown or missing values take the default. */
export function withDefaults(style: StyleModule | null, chosen: Record<string, string> = {}): Record<string, string> {
  const out: Record<string, string> = {};
  for (const s of style?.variants ?? []) {
    const v = chosen[s.key];
    out[s.key] = v && s.options.some((o) => o.value === v) ? v : s.default;
  }
  return out;
}

/** The base look: antd defaults plus the structural polish. Colours stay on the antd algorithm. */
export function baseTheme(ctx: StyleContext, bodyFont: string): ThemeConfig {
  const dark = ctx.mode === 'dark';
  return {
    algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: ctx.brand.primary,
      colorInfo: ctx.brand.primary,
      borderRadius: 10,
      borderRadiusLG: 16,
      borderRadiusSM: 8,
      controlHeight: 38,
      fontSize: 14,
      fontFamily: bodyFont,
      fontFamilyCode: BASE_MONO,
      colorBgLayout: dark ? '#0B0C0E' : '#F4F5F7',
      ...(dark ? {} : { colorBorderSecondary: '#ECEDF0' }),
    },
    components: {
      Layout: {
        headerBg: HEADER_BG,
        headerColor: '#FFFFFF',
        headerHeight: 60,
        headerPadding: '0 20px',
        // No siderBg: <Sider theme="light"> follows colorBgContainer in both modes.
      },
      Menu: {
        itemBorderRadius: 10,
        itemHeight: 44,
        itemMarginInline: 10,
        itemMarginBlock: 4,
        iconSize: 16,
        activeBarBorderWidth: 0,
      },
      Card: { headerFontSize: 15, headerHeight: 52, bodyPadding: 22 },
      // The label on a primary fill (dark ink for a light brand colour). Only here, not in the global
      // colorTextLightSolid, which antd also uses on dark surfaces (tooltips, avatars, solid tags).
      Button: { fontWeight: 600, primaryShadow: 'none', defaultShadow: 'none', dangerShadow: 'none', primaryColor: ctx.brand.onPrimary },
      Table: {
        cellPaddingBlock: 15,
        headerSplitColor: 'transparent',
        ...(dark ? {} : { headerBg: '#FAFAFB', headerColor: '#6B7079', borderColor: '#EFF0F2' }),
      },
      Statistic: { contentFontSize: 28 },
      // readable count badges (antd's small one is 14px)
      Badge: { indicatorHeight: 22, indicatorHeightSM: 20, textFontSize: 12, textFontSizeSM: 12, textFontWeight: 600 },
      Tag: { borderRadiusSM: 999 }, // pill tags
    },
  };
}

type Plain = Record<string, unknown>;
const isPlain = (v: unknown): v is Plain => typeof v === 'object' && v !== null && !Array.isArray(v) && typeof v !== 'function';

/** Deep merge for theme fragments: objects merge, everything else (arrays, functions, algorithm) replaces. */
export function mergeTheme<T extends object>(base: T, over: object | undefined): T {
  if (!over) return base;
  const out: Plain = { ...(base as unknown as Plain) };
  for (const [k, v] of Object.entries(over)) {
    if (v === undefined) continue;
    const cur = out[k];
    out[k] = isPlain(v) && isPlain(cur) && k !== 'algorithm' ? mergeTheme(cur, v) : v;
  }
  return out as unknown as T;
}

export type BuiltDesign = {
  theme: ThemeConfig;
  /** Theme for controls inside the header bar (always dark for a dark header). */
  headerTheme: ThemeConfig;
  cssVars: Record<string, string>;
  brand: ResolvedBrand;
  variants: Record<string, string>;
  /** Space between cards in px: use it for Row gutter and Flex gap. */
  gap: number;
  styleId: string;
  /** Words for <html data-design-variants>, e.g. "depth-more grey-neutral radius-3". */
  variantWords: string;
};

function compose(cfg: DesignConfig, mode: ThemeMode) {
  const style = cfg.style;
  const variants = withDefaults(style, cfg.variants);
  const brand = resolveBrand(cfg.brand, style, variants, mode);
  const ctx: StyleContext = { mode, variants, brand };
  const extra = style?.brandNotes?.(ctx) ?? [];
  if (extra.length) brand.notes.push(...extra);
  const fonts = typeof style?.fonts === 'function' ? style.fonts(variants) : style?.fonts;
  const bodyFont = fontStack(brand.bodyFont ?? fonts?.body);
  const merged = mergeTheme(baseTheme(ctx, bodyFont), style?.theme(ctx));
  // badge red: the white number at 4.5:1 or more (antd's #FF4D4F gives 3.3:1); a style's own Badge colour wins
  const red = typeof merged.token?.colorError === 'string' ? merged.token.colorError : '#FF4D4F';
  merged.components = { ...merged.components, Badge: { colorError: ensureContrast(red, '#FFFFFF', 4.8), ...merged.components?.Badge } };
  return { style, variants, brand, ctx, bodyFont, fonts, theme: merged };
}

export function buildDesign(cfg: DesignConfig, mode: ThemeMode): BuiltDesign {
  const { style, variants, brand, ctx, bodyFont, fonts, theme } = compose(cfg, mode);
  const headerDark = !style || style.header === 'dark';
  const headerTheme: ThemeConfig = headerDark ? { ...compose(cfg, 'dark').theme, inherit: false } : theme;

  const hasRadius = style?.variants.some((v) => v.key === 'radius');
  const radius = hasRadius ? radiusOf(variants) : { card: 16, panel: 12, control: 10, small: 8 };
  const styleGap = typeof style?.gap === 'function' ? style.gap(variants) : style?.gap;
  const gap = gapOf(variants, style ? (styleGap ?? 8) : 16);
  const pageBg = antdTheme.getDesignToken(theme).colorBgLayout;

  const cssVars: Record<string, string> = {
    '--ds-primary': brand.primary,
    '--ds-on-primary': brand.onPrimary,
    '--ds-secondary': brand.secondary ?? brand.primary,
    '--ds-font-body': bodyFont,
    '--ds-font-heading': (() => {
      const heading = brand.headingFont ?? fonts?.heading;
      const body = brand.bodyFont ?? fonts?.body;
      return heading && heading !== body ? fontStack(heading, bodyFont) : bodyFont;
    })(),
    '--ds-font-mono': fontStack(fonts?.mono, BASE_MONO),
    '--ds-header-bg': HEADER_BG,
    '--ds-page-bg': pageBg,
    '--ds-header-h': `${Number(theme.components?.Layout?.headerHeight ?? 60)}px`,
    ...radiusVars(radius, gap),
    ...Object.fromEntries(brand.palette.map((c, i) => [`--ds-cat-${i + 1}`, c])),
    ...(style?.cssVars?.(ctx) ?? {}),
  };

  return {
    theme,
    headerTheme,
    cssVars,
    brand,
    variants,
    gap,
    styleId: style?.id ?? 'default',
    variantWords: Object.entries(variants).map(([k, v]) => `${k}-${v}`).join(' '),
  };
}
