// Client brand resolver: takes the client's colours and fonts and keeps only what the
// active design style allows. The style stays in charge of shape, depth, spacing and
// motion; the client brand never reaches those. Every refused or changed input becomes
// a plain-language note (logged once in the browser console, and reported by the skill).

import type { BrandPolicy, ClientBrand, ResolvedBrand, StyleModule, ThemeMode } from './types';
import { contrast, ensureContrast, isHex, readableOn } from './color';

/** Dark label colour for light fills. */
export const INK = '#141414';

/** Ant Design's default primary - the colour when there is no client brand. */
export const ANTD_PRIMARY = '#1677FF';

/** antd preset colours (cyan, gold, purple, magenta, green) after the primary: the default chart series. */
export const ANTD_CATEGORICAL = ['#13C2C2', '#FAAD14', '#722ED1', '#EB2F96', '#52C41A'];

/** Policy for the Default look (no style module): the client brand may set everything. */
export const OPEN_POLICY: BrandPolicy = {
  primary: true,
  secondary: 'allowed',
  palette: 'allowed',
  bodyFont: true,
  headingFont: true,
  pastel: 'keep',
  minAccentContrast: 0,
};

export function policyFor(style: StyleModule | null, variants: Record<string, string>): BrandPolicy {
  if (!style) return OPEN_POLICY;
  return typeof style.brandPolicy === 'function' ? style.brandPolicy(variants) : style.brandPolicy;
}

export function resolveBrand(
  input: ClientBrand | undefined,
  style: StyleModule | null,
  variants: Record<string, string>,
  mode: ThemeMode,
): ResolvedBrand {
  const policy = policyFor(style, variants);
  const styleName = style?.name ?? 'Default';
  const notes: string[] = [];
  const b = input ?? {};

  // ---- primary ----
  let primary = ANTD_PRIMARY;
  let fromClient = false;
  if (b.primary !== undefined) {
    if (!isHex(b.primary)) notes.push(`Brand primary "${b.primary}" is not a hex colour; kept ${ANTD_PRIMARY}.`);
    else if (!policy.primary) notes.push(`${styleName} keeps its own accent; the brand primary ${b.primary} is not used.`);
    else {
      primary = b.primary.toUpperCase();
      fromClient = true;
    }
  }
  const note = (text: string) => {
    if (fromClient) notes.push(text);
  };

  // Label on the primary fill: white needs 4.5:1.
  let onPrimary = '#FFFFFF';
  if (contrast('#FFFFFF', primary) < 4.5 && policy.pastel !== 'keep') {
    const lightColour = contrast(INK, primary) >= 7;
    if (policy.pastel === 'ink-label' && lightColour) {
      onPrimary = INK;
      note(`Brand primary ${primary} is light; labels on it use dark ink.`);
    } else {
      const fixed = ensureContrast(primary, '#FFFFFF', 4.5);
      note(`${styleName} keeps white labels at 4.5:1 on the accent; ${primary} became ${fixed}.`);
      primary = fixed;
    }
  } else if (policy.pastel === 'keep') {
    onPrimary = readableOn(primary, INK) === '#FFFFFF' || contrast('#FFFFFF', primary) >= 3 ? '#FFFFFF' : INK;
  }

  // A light primary used as an accent line / icon must still show on white (non-text 3:1).
  const min = policy.minAccentContrast ?? 0;
  if (min > 0 && mode === 'light' && onPrimary === '#FFFFFF') {
    const fixed = ensureContrast(primary, '#FFFFFF', min);
    if (fixed !== primary) {
      note(`Brand primary ${primary} is too light on white (under ${min}:1); the accent uses ${fixed}.`);
      primary = fixed;
    }
  }

  // ---- secondary and palette ----
  let secondary: string | undefined;
  const extra: string[] = [];
  if (b.secondary !== undefined) {
    if (!isHex(b.secondary)) notes.push(`Brand secondary "${b.secondary}" is not a hex colour; ignored.`);
    else if (policy.secondary === 'ignored') notes.push(`${styleName} does not take a second brand colour; ${b.secondary} is not used.`);
    else if (policy.secondary === 'allowed') secondary = b.secondary.toUpperCase();
    else extra.push(b.secondary.toUpperCase());
  }
  if (b.palette?.length) {
    const valid = b.palette.filter(isHex).map((c) => c.toUpperCase());
    if (valid.length !== b.palette.length) notes.push('Some brand palette entries are not hex colours; they were skipped.');
    if (policy.palette === 'ignored') notes.push(`${styleName} keeps its own categorical palette; the brand palette is not used.`);
    else extra.push(...valid);
  }

  const styleDefault = style?.palette?.({ mode, variants, primary }) ?? [primary, ...ANTD_CATEGORICAL];
  const brandSeries = [primary, ...(secondary ? [secondary] : []), ...extra];
  const palette = brandSeries.length > 1 ? dedupe([...brandSeries, ...styleDefault]).slice(0, 8) : styleDefault;

  // ---- fonts ----
  let bodyFont: string | undefined;
  let headingFont: string | undefined;
  if (b.fontFamily) {
    if (policy.bodyFont) bodyFont = b.fontFamily;
    else notes.push(`${styleName} keeps its own body font; "${b.fontFamily}" is not used.`);
  }
  if (b.headingFontFamily) {
    if (policy.headingFont) headingFont = b.headingFontFamily;
    else notes.push(`${styleName} keeps its own heading font; "${b.headingFontFamily}" is not used.`);
  }

  const mark = (b.mark?.trim() || (b.name?.trim() || 'Product')[0].toUpperCase()).slice(0, 3);
  return { name: b.name, logo: b.logo, mark, primary, onPrimary, secondary, palette, bodyFont, headingFont, notes };
}

/** The app's favicon: the brand logo, or the brand mark drawn as an SVG (the mark's letters on the primary). */
export function faviconHref(brand: ResolvedBrand): string {
  if (brand.logo) return brand.logo;
  const text = brand.mark.replace(/[<>&"']/g, '');
  const size = text.length > 2 ? 11 : text.length > 1 ? 14 : 18;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${brand.primary}"/>` +
    `<text x="16" y="16" dy="0.35em" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, Arial, sans-serif" ` +
    `font-size="${size}" font-weight="700" fill="${brand.onPrimary}">${text}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function dedupe(list: string[]): string[] {
  return [...new Set(list.map((c) => c.toUpperCase()))];
}
