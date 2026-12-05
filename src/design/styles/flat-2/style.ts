// Flat 2.0 (kit key flat-2, alias enhanced-flat): Flat structure with three tokenized grants on top -
// 135deg oklab gradients, accent glows and soft Material-2 shadows - spent only on what matters.
// Source: g-agent-kit shadcn-studio-design/guidelines/flat-2.md and tokens/flat-2.css (example layer),
// tokens/variants/flat-2-vivid.css (Bright, Vivid). Every colour here is a role: style-fixed neutrals
// (the kit Neutral greys) or a derivation of ctx.brand.primary. The kit brand colour is never used.
import type { ThemeConfig } from 'antd';
import type { StyleContext, StyleModule, ThemeMode } from '../../base/types';
import { alpha, ensureContrast, toHex, toRgb } from '../../base/color';
import { GAP_SETTING, RADIUS_SETTING, radiusOf, radiusTokens } from '../../base/scales';

const WHITE = '#FFFFFF';
const BLACK = '#000000';
const NONE = '0 0 #0000';

// ---------------------------------------------------------------------------------------------
// OKLab / OKLCH helpers (the kit mixes in oklab and clamps in oklch; hex in, hex out)
// ---------------------------------------------------------------------------------------------
type Lab = { L: number; a: number; b: number };
type Lin = [number, number, number];

const toLinear = (v: number) => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const toGamma = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

function labOf(hex: string): Lab {
  const { r, g, b } = toRgb(hex);
  const R = toLinear(r);
  const G = toLinear(g);
  const B = toLinear(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

function linearOf({ L, a, b }: Lab): Lin {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const inGamut = (v: Lin) => v.every((c) => c >= -0.0005 && c <= 1.0005);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const hexOfLinear = (v: Lin) => toHex({ r: toGamma(clamp01(v[0])), g: toGamma(clamp01(v[1])), b: toGamma(clamp01(v[2])) });

/** OKLCH to hex; an out-of-gamut colour loses chroma (hue and lightness stay). */
function lchHex(L: number, C: number, h: number): string {
  const rad = (h * Math.PI) / 180;
  let c = C;
  for (let i = 0; i < 80; i += 1) {
    const v = linearOf({ L, a: c * Math.cos(rad), b: c * Math.sin(rad) });
    if (inGamut(v) || c <= 0) return hexOfLinear(v);
    c = Math.max(0, c - 0.003);
  }
  return hexOfLinear(linearOf({ L, a: 0, b: 0 }));
}

function lch(hex: string): { L: number; C: number; h: number } {
  const { L, a, b } = labOf(hex);
  return { L, C: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

/** color-mix(in oklab, a, b t). */
function mixOk(a: string, b: string, t: number): string {
  const x = labOf(a);
  const y = labOf(b);
  const L = x.L + (y.L - x.L) * t;
  const A = x.a + (y.a - x.a) * t;
  const B = x.b + (y.b - x.b) * t;
  return lchHex(L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360);
}

const withL = (hex: string, L: number) => {
  const c = lch(hex);
  return lchHex(L, c.C, c.h);
};
const turn = (hex: string, deg: number) => {
  const c = lch(hex);
  return lchHex(c.L, c.C, c.h + deg);
};
const capChroma = (hex: string, max: number) => {
  const c = lch(hex);
  return c.C <= max ? hex : lchHex(c.L, max, c.h);
};

// ---------------------------------------------------------------------------------------------
// Style-fixed neutrals: the kit Grey "Neutral" (GS12 greys, dark charcoal at hue 262 chroma .007)
// ---------------------------------------------------------------------------------------------
type Surfaces = {
  page: string;
  card: string;
  /** Card paint: the card tone, or a translucent tile on the Grey Brand dark ground. */
  cardFill: string;
  sidebar: string;
  sidebarFill: string;
  /** backdrop-filter of cards and the floating sidebar ('none' except Grey Brand dark). */
  blur: string;
  popover: string;
  dialog: string;
  inset: string;
  /** A field on a lifted dark layer: one step above the layer tone. */
  fieldLift: string;
  line: string;
  ink: string;
  muted: string;
  tertiary: string;
  quaternary: string;
  pressed: string;
};

const NEUTRAL: Record<ThemeMode, Omit<Surfaces, 'cardFill' | 'sidebarFill' | 'blur' | 'popover' | 'dialog' | 'fieldLift'>> = {
  light: {
    page: '#F4F5F7',
    card: '#FFFFFF',
    sidebar: '#F8F9FB',
    inset: '#F4F5F7',
    line: '#E2E5EA',
    ink: '#0F172A',
    muted: '#4A5568',
    tertiary: '#5F6B80',
    quaternary: '#A6B0C3',
    pressed: '#DFE3EA',
  },
  dark: {
    page: '#0F1114',
    card: '#191B1E',
    sidebar: '#191B1E',
    inset: '#212326',
    line: '#2F3135',
    ink: '#EDF1F7',
    muted: '#ADB0B5',
    tertiary: '#8F949B',
    quaternary: '#5C6066',
    pressed: '#141619',
  },
};

/** Switch off track and checkbox / radio edge: kit neutral-500, 3:1 or more on the card in both modes. */
const TRACK_STRONG = '#5F6B80';
/** Kit negative soft fill (invalid field), fixed per mode. */
const NEGATIVE_SOFT: Record<ThemeMode, string> = { light: '#FDD5D5', dark: '#6B1515' };
/** Destructive base: the kit red per mode (white label 4.7:1 or more). */
const DESTRUCTIVE: Record<ThemeMode, string> = { light: '#E7000B', dark: '#DC2626' };

function surfacesOf(ctx: StyleContext): Surfaces {
  const dark = ctx.mode === 'dark';
  const n = NEUTRAL[ctx.mode];
  const P = ctx.brand.primary;
  let s: Omit<Surfaces, 'popover' | 'dialog' | 'fieldLift'> = { ...n, cardFill: n.card, sidebarFill: n.sidebar, blur: 'none' };

  if (ctx.variants.grey === 'brand') {
    if (!dark) {
      // Grey Brand light: page, plates and lines 2.5% toward the primary, chroma capped (a trace only).
      const page = capChroma(mixOk(n.page, P, 0.025), 0.006);
      s = {
        ...s,
        page,
        inset: page,
        sidebar: capChroma(mixOk(n.sidebar, P, 0.025), 0.006),
        sidebarFill: capChroma(mixOk(n.sidebar, P, 0.025), 0.006),
        line: capChroma(mixOk(n.line, P, 0.025), 0.006),
        muted: mixOk(n.muted, n.ink, 0.06),
      };
    } else {
      // Grey Brand dark ("Aurora" ground): deep brand-hued canvas, 80% card tiles with a blur.
      const { C, h } = lch(P);
      const k = C < 0.01 ? 0 : 1;
      const card = lchHex(0.235, 0.014 * k, h);
      const sidebar = lchHex(0.21, 0.014 * k, h);
      const ink = lchHex(0.96, 0.005 * k, h);
      const muted = lchHex(0.76, 0.018 * k, h);
      s = {
        ...s,
        page: lchHex(0.11, 0.012 * k, h),
        card,
        cardFill: alpha(card, 0.8),
        sidebar,
        sidebarFill: alpha(sidebar, 0.8),
        blur: 'blur(24px) saturate(1.3)',
        inset: lchHex(0.27, 0.016 * k, h),
        line: mixOk(card, WHITE, 0.09),
        ink,
        muted,
        tertiary: ensureContrast(mixOk(muted, card, 0.25), card, 4.5),
        pressed: lchHex(0.17, 0.012 * k, h),
      };
    }
  }

  const popover = dark ? mixOk(s.card, WHITE, 0.06) : s.card;
  return {
    ...s,
    popover,
    dialog: dark ? mixOk(s.card, WHITE, 0.08) : s.card,
    fieldLift: dark ? mixOk(popover, WHITE, 0.1) : s.inset,
  };
}

// ---------------------------------------------------------------------------------------------
// Effects ladders (kit values; "a" = alpha percent of the shadow or glow ink)
// ---------------------------------------------------------------------------------------------
type Effects = 'balanced' | 'bright' | 'vivid';
type Layer = [y: number, blur: number, spread: number, a: number];
type Ladder = { xs: Layer[]; sm: Layer[]; md: Layer[]; lg: Layer[]; xl: Layer[]; card1: Layer[]; card2: Layer[] };
type GlowSet = { primary: Layer[]; hover: Layer[]; chip: Layer[]; nav: Layer[]; navHover: Layer[] };

const SHADOWS: Record<Effects, Record<ThemeMode, Ladder>> = {
  balanced: {
    light: {
      xs: [[1, 2, 0, 6]],
      sm: [[1, 2, 0, 6], [2, 6, 0, 6]],
      md: [[1, 2, 0, 5], [4, 12, 0, 7], [12, 28, -6, 10]],
      lg: [[2, 4, 0, 6], [8, 16, -4, 12], [16, 32, -10, 16]],
      xl: [[4, 8, 0, 7], [12, 24, -6, 14], [20, 36, -12, 20]],
      card1: [[1, 2, 0, 6], [2, 6, 0, 6]],
      card2: [[1, 2, 0, 5], [4, 12, 0, 7], [12, 28, -6, 10]],
    },
    dark: {
      xs: [[1, 2, 0, 35]],
      sm: [[1, 2, 0, 40], [2, 6, 0, 30]],
      md: [[1, 2, 0, 40], [6, 16, 0, 36], [16, 32, -8, 40]],
      lg: [[2, 4, 0, 45], [8, 16, -4, 50], [16, 32, -10, 55]],
      xl: [[4, 8, 0, 45], [12, 24, -6, 50], [20, 36, -12, 60]],
      card1: [[1, 2, 0, 40]],
      card2: [[1, 2, 0, 40], [4, 12, -2, 45]],
    },
  },
  bright: {
    light: {
      xs: [[1, 2, 0, 9]],
      sm: [[1, 2, 0, 8], [2, 6, 0, 9]],
      md: [[1, 2, 0, 7], [4, 12, 0, 10], [12, 28, -6, 15]],
      lg: [[2, 4, 0, 8], [10, 20, -6, 16], [18, 32, -12, 24]],
      xl: [[2, 6, 0, 8], [12, 24, -8, 18], [24, 40, -20, 34]],
      card1: [[1, 3, 0, 8], [4, 12, -4, 16]],
      card2: [[1, 3, 0, 8], [6, 14, -4, 16], [12, 24, -8, 24]],
    },
    dark: {
      xs: [[1, 2, 0, 45]],
      sm: [[1, 2, 0, 50], [2, 6, 0, 40]],
      md: [[1, 2, 0, 50], [6, 16, 0, 46], [16, 32, -8, 50]],
      lg: [[2, 4, 0, 55], [10, 20, -6, 60], [18, 32, -12, 70]],
      xl: [[2, 6, 0, 55], [12, 24, -8, 65], [24, 40, -20, 80]],
      card1: [[1, 2, 0, 45]],
      card2: [[1, 2, 0, 45], [6, 14, -4, 50]],
    },
  },
  vivid: {
    light: {
      xs: [[1, 2, 0, 9]],
      sm: [[1, 2, 0, 8], [2, 6, 0, 9]],
      md: [[1, 2, 0, 8], [6, 14, 0, 12], [14, 30, -6, 18]],
      lg: [[2, 4, 0, 10], [10, 20, -6, 20], [18, 32, -12, 30]],
      xl: [[2, 6, 0, 10], [12, 24, -8, 22], [24, 40, -20, 40]],
      card1: [[1, 3, 0, 10], [8, 18, -6, 22]],
      card2: [[2, 4, 0, 10], [10, 20, -6, 20], [18, 32, -12, 30]],
    },
    dark: {
      xs: [[1, 2, 0, 45]],
      sm: [[1, 2, 0, 50], [2, 6, 0, 40]],
      md: [[1, 2, 0, 50], [6, 16, 0, 46], [16, 32, -8, 50]],
      lg: [[2, 4, 0, 55], [10, 20, -6, 60], [18, 32, -12, 70]],
      xl: [[2, 6, 0, 55], [12, 24, -8, 65], [24, 40, -20, 80]],
      card1: [[1, 2, 0, 45]],
      card2: [[1, 2, 0, 45], [6, 14, -4, 50]],
    },
  },
};

const GLOWS: Record<Effects, Record<ThemeMode, GlowSet>> = {
  balanced: {
    light: { primary: [[6, 20, 0, 35]], hover: [[8, 24, 0, 45]], chip: [[4, 12, 0, 25]], nav: [[4, 12, 0, 25]], navHover: [[8, 24, 0, 45]] },
    dark: { primary: [[2, 14, 0, 30]], hover: [[2, 18, 0, 38]], chip: [[2, 12, 0, 26]], nav: [[2, 12, 0, 26]], navHover: [[2, 18, 0, 38]] },
  },
  bright: {
    light: {
      primary: [[2, 6, 0, 22], [6, 18, 0, 34]],
      hover: [[2, 6, 0, 26], [8, 24, 0, 46]],
      chip: [[4, 14, 0, 30]],
      nav: [[2, 6, 0, 26], [8, 24, 0, 44]],
      navHover: [[2, 8, 0, 30], [10, 30, 0, 54]],
    },
    dark: { primary: [[2, 16, 0, 36]], hover: [[2, 20, 0, 44]], chip: [[2, 12, 0, 30]], nav: [[2, 16, 0, 40]], navHover: [[2, 20, 0, 48]] },
  },
  vivid: {
    light: {
      primary: [[2, 8, 0, 28], [8, 22, 0, 44]],
      hover: [[3, 10, 0, 32], [10, 28, 0, 56]],
      chip: [[4, 14, 0, 34]],
      nav: [[2, 8, 0, 34], [10, 26, 0, 54]],
      navHover: [[3, 10, 0, 38], [12, 32, 0, 64]],
    },
    dark: { primary: [[2, 16, 0, 42]], hover: [[2, 20, 0, 50]], chip: [[2, 12, 0, 34]], nav: [[2, 16, 0, 46]], navHover: [[2, 20, 0, 54]] },
  },
};

/** Lit top edge of an accent fill and its hover (white alpha percent). */
const HIGHLIGHT: Record<Effects, Record<ThemeMode, [rest: number, hover: number, ring: number]>> = {
  balanced: { light: [22, 32, 12], dark: [16, 26, 12] },
  bright: { light: [28, 38, 14], dark: [22, 32, 14] },
  vivid: { light: [38, 50, 18], dark: [32, 44, 18] },
};
/** Rim of raised layers and (Bright / Vivid light, all dark) of cards: white alpha percent. */
const RIM: Record<Effects, Record<ThemeMode, number>> = {
  balanced: { light: 0, dark: 6 },
  bright: { light: 6, dark: 10 },
  vivid: { light: 10, dark: 14 },
};
/** Dark card top light (the dark pass, rule D4). */
const CARD_TOP_LIGHT: Record<Effects, number> = { balanced: 6, bright: 8, vivid: 10 };

const white = (pct: number) => `rgba(255, 255, 255, ${pct / 100})`;
const shadow = (ink: string, layers: Layer[]) =>
  layers.map(([y, blur, spread, a]) => `0 ${y}px ${blur}px${spread ? ` ${spread}px` : ''} ${alpha(ink, a / 100)}`).join(', ');
const join = (...parts: string[]) => parts.filter((p) => p && p !== NONE).join(', ') || NONE;

// ---------------------------------------------------------------------------------------------
// Everything Flat 2.0 derives for one context
// ---------------------------------------------------------------------------------------------
type Design = ReturnType<typeof derive>;

function derive(ctx: StyleContext) {
  const dark = ctx.mode === 'dark';
  const mode = ctx.mode;
  const effects: Effects = ctx.variants.effects === 'bright' || ctx.variants.effects === 'vivid' ? ctx.variants.effects : 'balanced';
  const s = surfacesOf(ctx);
  const P = ctx.brand.primary;
  const onP = ctx.brand.onPrimary;
  const whiteLabel = onP.toUpperCase() === WHITE;
  const pl = lch(P);

  // ---- loud pair (F2-3, F2-4, F2-14e): 135deg in oklab; Bright and Vivid run 160deg with a deeper end ----
  const clampStart = (hex: string) => {
    const { L } = lch(hex);
    return L > 0.7 || L <= 0.56 ? hex : withL(hex, 0.56);
  };
  const deepLight = (hex: string) => {
    const { L } = lch(hex);
    return L > 0.6 ? withL(hex, Math.max(L, 0.74)) : hex;
  };
  const deepDark = (hex: string) => {
    const { L } = lch(hex);
    const floor = Math.max(L, 0.48);
    return withL(hex, L > 0.6 ? Math.max(L, 0.74) : floor);
  };
  let gradFrom = clampStart(mixOk(P, WHITE, dark ? 0.02 : 0.1));
  let gradTo: string;
  if (effects === 'balanced') gradTo = mixOk(P, BLACK, dark ? 0.04 : 0.08);
  else if (effects === 'bright') gradTo = dark ? deepDark(turn(mixOk(P, BLACK, 0.08), 6)) : deepLight(turn(mixOk(P, BLACK, 0.16), 12));
  else gradTo = dark ? deepDark(turn(mixOk(P, BLACK, 0.1), 8)) : deepLight(turn(mixOk(P, BLACK, 0.24), 16));
  if (whiteLabel) {
    // F2-14f: the white label keeps 4.5:1 at every point of the fill.
    gradFrom = ensureContrast(gradFrom, WHITE, 4.5);
    gradTo = ensureContrast(gradTo, WHITE, 4.5);
  }
  const angle = effects === 'balanced' ? 135 : 160;
  const grad = `linear-gradient(${angle}deg in oklab, ${gradFrom}, ${gradTo})`;

  // ---- control pair (F2-4a): subtle, surface tier, never counts in the loud budget ----
  const ctlFrom = mixOk(P, WHITE, dark ? 0.04 : 0.06);
  const ctlTo = mixOk(P, BLACK, dark ? 0.04 : 0.05);
  const gradCtl = `linear-gradient(135deg in oklab, ${ctlFrom}, ${ctlTo})`;

  // ---- soft pair (selected soft: segment / tab / toggle on) and the flat accent tint ----
  const accent = dark ? lchHex(0.34, Math.min(pl.C, 0.09), pl.h) : mixOk(P, WHITE, 0.88);
  const softFrom = dark ? lchHex(0.37, Math.min(pl.C, 0.1), pl.h) : mixOk(accent, WHITE, 0.4);
  const gradSoft = `linear-gradient(135deg in oklab, ${softFrom}, ${accent})`;
  const accentInk = dark ? ensureContrast(mixOk(P, WHITE, 0.7), softFrom, 4.5) : ensureContrast(mixOk(P, BLACK, 0.3), accent, 5);
  const accentText = dark ? ensureContrast(mixOk(P, WHITE, 0.3), s.card, 4.5) : ensureContrast(P, s.card, 4.5);
  const ring = dark ? ensureContrast(mixOk(P, WHITE, 0.25), s.page, 3) : ensureContrast(mixOk(P, WHITE, 0.2), s.page, 3);

  // ---- tints: rows and items hover with a cool brand tint, never a grey step ----
  const tintBase = dark ? mixOk(P, WHITE, 0.55) : P;
  const tint = alpha(tintBase, dark ? 0.09 : 0.07);
  const tintPress = alpha(tintBase, dark ? 0.15 : 0.12);
  const track = alpha(P, 0.2);

  // ---- destructive (S8: one step deeper than the base red) ----
  const error = DESTRUCTIVE[mode];
  const danger = mixOk(error, BLACK, dark ? 0.06 : 0.08);
  // the deep red is made for solid fills (white label); as a label or outline it must read 4.5:1 on the grey plate
  // a control takes on a card (the lighter of the surfaces it sits on in dark, the greyer in light)
  const dangerText = dark ? ensureContrast(mixOk(error, WHITE, 0.3), s.inset, 4.5) : ensureContrast(error, s.inset, 4.5);

  // ---- shadows (F2-7, F2-13; per mode, F2-10) ----
  const ladder = SHADOWS[effects][mode];
  let shInk: string;
  if (dark) shInk = effects === 'balanced' ? BLACK : mixOk(s.page, BLACK, 0.7);
  else shInk = effects === 'balanced' ? s.ink : mixOk(s.ink, P, effects === 'bright' ? 0.3 : 0.42);
  const sh = {
    xs: shadow(shInk, ladder.xs),
    sm: shadow(shInk, ladder.sm),
    md: shadow(shInk, ladder.md),
    lg: shadow(shInk, ladder.lg),
    xl: shadow(shInk, ladder.xl),
  };
  const rimPct = RIM[effects][mode];
  const rim = rimPct ? `inset 0 1px 0 ${white(rimPct)}` : NONE;
  const edge = dark ? `0 0 0 1px ${white(8)}` : NONE;
  const cardTop = dark ? `inset 0 1px 0 ${white(CARD_TOP_LIGHT[effects])}` : effects === 'balanced' ? NONE : rim;
  const cardRest = join(cardTop, shadow(shInk, ladder.card1));
  const cardHover = join(cardTop, shadow(shInk, ladder.card2));
  const [hl, hlHover, hlRing] = HIGHLIGHT[effects][mode];

  // ---- glows (F2-6, F2-9a): dark glows are the brand lifted to L 0.62 or more, full chroma ----
  const glowInk = dark ? lchHex(Math.max(pl.L, 0.62), pl.C, pl.h) : P;
  const gs = GLOWS[effects][mode];
  const glow = {
    primary: shadow(glowInk, gs.primary),
    hover: shadow(glowInk, gs.hover),
    chip: shadow(glowInk, gs.chip),
    nav: shadow(glowInk, gs.nav),
    navHover: shadow(glowInk, gs.navHover),
  };

  // ---- canvas glows (S1): Grey Brand only; two corner lights, glow 2 is the accent +25deg ----
  let canvasGlows = 'none';
  if (ctx.variants.grey === 'brand') {
    if (!dark) {
      const g2 = turn(mixOk(P, WHITE, 0.2), 25);
      canvasGlows =
        `radial-gradient(55vw 55vw at 0% 0%, ${alpha(P, 0.12)}, ${alpha(P, 0.05)} 50%, transparent 100%), ` +
        `radial-gradient(55vw 55vw at 100% 100%, ${alpha(g2, 0.11)}, ${alpha(g2, 0.05)} 50%, transparent 100%)`;
    } else {
      // D2: the stops sit at L 0.21 (below the card); strength is chroma, kept in gamut.
      const cap = 0.042 + 0.08 * clamp01((60 - Math.abs(pl.h - 280)) / 30);
      const c = Math.min(pl.C, 0.05, cap);
      const g1a = lchHex(0.21, c, pl.h);
      const g1b = lchHex(0.2, c, pl.h);
      const g2a = lchHex(0.21, c, pl.h + 25);
      const g2b = lchHex(0.2, c, pl.h + 25);
      canvasGlows =
        `radial-gradient(55vw 55vw at 0% 0%, ${alpha(g1a, 0.9)}, ${alpha(g1b, 0.36)} 50%, transparent 100%), ` +
        `radial-gradient(55vw 55vw at 100% 100%, ${alpha(g2a, 0.9)}, ${alpha(g2b, 0.36)} 50%, transparent 100%)`;
    }
  }

  // Bright / Vivid light: the muted ink steps 15% toward the ink (V9).
  const muted = !dark && effects !== 'balanced' ? mixOk(s.muted, s.ink, 0.15) : s.muted;

  return {
    dark,
    effects,
    s: { ...s, muted },
    P,
    onP,
    grad,
    gradFrom,
    gradTo,
    gradCtl,
    gradSoft,
    accent,
    accentInk,
    accentText,
    ring,
    tint,
    tintPress,
    track,
    error,
    danger,
    dangerText,
    sh,
    rim,
    edge,
    high: join(rim, sh.lg, edge),
    overlay: join(rim, sh.xl, edge),
    cardRest,
    cardHover,
    ctlHover: dark ? `inset 0 0 0 1px ${white(10)}, ${sh.xs}` : sh.sm,
    liftEdge: dark ? `0 0 0 1px ${white(18)}` : NONE,
    hl: `inset 0 1px 0 ${white(hl)}`,
    hlHover: `inset 0 1px 0 ${white(hlHover)}, inset 0 0 0 1px ${white(hlRing)}`,
    press: dark ? 'inset 0 1px 3px rgba(0, 0, 0, 0.4)' : 'inset 0 1px 2px rgba(0, 0, 0, 0.22)',
    pressMask: dark ? 'rgba(0, 0, 0, 0.2)' : 'rgba(0, 0, 0, 0.1)',
    markHover: white(dark ? 22 : 12),
    well: `inset 0 1px 2px ${alpha(shInk, dark ? 0.4 : 0.12)}`,
    thumb: dark
      ? `0 0 0 0.5px ${alpha(shInk, 0.3)}, 0 1px 2px ${alpha(shInk, 0.45)}, 0 2px 6px ${alpha(shInk, 0.3)}`
      : `0 0 0 0.5px ${alpha(shInk, 0.1)}, 0 1px 2px ${alpha(shInk, 0.18)}, 0 2px 5px ${alpha(shInk, 0.1)}`,
    thumbHover: dark
      ? `0 0 0 0.5px ${alpha(shInk, 0.3)}, 0 2px 4px ${alpha(shInk, 0.5)}, 0 4px 12px ${alpha(shInk, 0.36)}`
      : `0 0 0 0.5px ${alpha(shInk, 0.1)}, 0 2px 4px ${alpha(shInk, 0.2)}, 0 4px 10px ${alpha(shInk, 0.12)}`,
    drawer: dark ? join(rim, sh.xl, edge) : '0 2px 4px rgba(0, 0, 0, 0.06), 0 8px 24px rgba(0, 0, 0, 0.1)',
    glow,
    canvasGlows,
    focusGlow: effects === 'balanced' ? 'none' : `drop-shadow(0 0 6px ${alpha(ring, dark ? 0.65 : 0.55)})`,
    disabled: mixOk(s.card, s.ink, 0.06),
    disabledInk: mixOk(s.card, s.ink, 0.42),
    trackStrongHover: mixOk(TRACK_STRONG, s.ink, 0.2),
    // Status tag labels: antd writes the raw status colour as text (under 4.5:1); the style keeps 4.5:1 on the tag fill.
    statusText: {
      success: statusInk('#52C41A', s, dark),
      warning: statusInk('#FAAD14', s, dark),
      error: statusInk(error, s, dark),
      info: statusInk(P, s, dark),
    },
  };
}

/** A status label that reads 4.5:1 on its soft tag fill (the fill is about 10% of the status colour over the card). */
function statusInk(base: string, s: Surfaces, dark: boolean): string {
  const fill = dark ? mixOk(s.card, base, 0.18) : mixOk(WHITE, base, 0.1);
  return ensureContrast(mixOk(base, dark ? WHITE : BLACK, dark ? 0.3 : 0.25), fill, 4.5);
}

// ---------------------------------------------------------------------------------------------
// antd theme
// ---------------------------------------------------------------------------------------------
function themeOf(ctx: StyleContext, d: Design): ThemeConfig {
  const r = radiusOf(ctx.variants);
  const control = r.control === 999 ? 999 : r.control;
  const inner = r.control === 999 ? 999 : Math.max(8, r.control - 4);
  const panelInner = Math.max(8, r.panel - 4);
  const { s } = d;

  return {
    token: {
      ...radiusTokens(r),
      controlHeight: 40,
      controlHeightSM: 32,
      controlHeightLG: 48,
      fontSize: 14,
      fontSizeLG: 16,
      fontSizeHeading1: 32,
      fontSizeHeading2: 24,
      fontSizeHeading3: 20,
      fontSizeHeading4: 16,
      fontSizeHeading5: 14,
      fontWeightStrong: 600,
      lineWidthFocus: 2,
      colorTextBase: s.ink,
      colorBgBase: d.dark ? s.page : WHITE,
      colorBgLayout: s.page,
      colorBgContainer: s.card,
      colorBgElevated: s.popover,
      colorBgSpotlight: d.dark ? '#EDF1F7' : '#0F172A',
      colorBorder: s.line,
      colorBorderSecondary: s.line,
      colorSplit: s.line,
      colorText: s.ink,
      colorTextHeading: s.ink,
      colorTextSecondary: s.muted,
      colorTextDescription: s.muted,
      colorTextTertiary: s.tertiary,
      colorTextQuaternary: s.quaternary,
      colorTextPlaceholder: s.muted,
      colorTextDisabled: d.disabledInk,
      colorBgContainerDisabled: d.disabled,
      colorLink: d.accentText,
      colorLinkHover: d.dark ? mixOk(d.accentText, WHITE, 0.15) : mixOk(d.accentText, BLACK, 0.12),
      colorLinkActive: d.dark ? mixOk(d.accentText, BLACK, 0.1) : mixOk(d.accentText, BLACK, 0.22),
      colorError: d.error,
      controlItemBgHover: d.tint,
      controlItemBgActive: d.accent,
      controlItemBgActiveHover: d.dark ? mixOk(d.accent, WHITE, 0.06) : mixOk(d.accent, d.P, 0.08),
      colorBgTextHover: d.tint,
      colorBgTextActive: d.tintPress,
      boxShadow: d.overlay,
      boxShadowSecondary: d.high,
      boxShadowTertiary: d.cardRest,
      motionDurationMid: '0.333s',
      motionDurationSlow: '0.4s',
      motionEaseInOut: 'cubic-bezier(0.05, 0.7, 0.1, 1)',
      motionEaseOut: 'cubic-bezier(0.2, 0, 0, 1)',
    },
    components: {
      Layout: {
        headerBg: 'transparent',
        headerColor: s.ink,
        headerHeight: 80,
        headerPadding: '0 24px',
        bodyBg: 'transparent',
        siderBg: 'transparent',
        lightSiderBg: 'transparent',
      },
      Menu: {
        itemHeight: 40,
        itemBorderRadius: control,
        itemMarginInline: 0,
        itemMarginBlock: 4,
        itemPaddingInline: 12,
        iconSize: 16,
        iconMarginInlineEnd: 10,
        itemBg: 'transparent',
        subMenuItemBg: 'transparent',
        itemColor: s.ink,
        itemHoverColor: s.ink,
        itemHoverBg: d.tint,
        itemActiveBg: d.tintPress,
        itemSelectedBg: d.P,
        itemSelectedColor: d.onP,
        activeBarBorderWidth: 0,
        activeBarWidth: 0,
      },
      Card: {
        headerBg: 'transparent',
        headerFontSize: 16,
        headerHeight: 56,
        headerPadding: 24,
        bodyPadding: 24,
        colorBorderSecondary: 'transparent',
      },
      Button: {
        fontWeight: 500,
        contentFontSize: 16,
        contentFontSizeLG: 16,
        contentFontSizeSM: 14,
        contentLineHeight: 1.5,
        paddingInline: 16,
        paddingInlineLG: 16,
        paddingInlineSM: 12,
        primaryShadow: 'none',
        defaultShadow: 'none',
        dangerShadow: 'none',
        primaryColor: d.onP,
        dangerColor: WHITE,
        defaultColor: s.ink,
        defaultBg: s.card,
        defaultBorderColor: s.line,
        defaultHoverBg: s.card,
        defaultHoverColor: s.ink,
        defaultHoverBorderColor: s.line,
        defaultActiveBg: s.card,
        defaultActiveColor: s.ink,
        defaultActiveBorderColor: s.line,
        textTextColor: s.ink,
        textTextHoverColor: s.ink,
        textTextActiveColor: s.ink,
        textHoverBg: s.card,
        onlyIconSize: 16,
        // every size keeps the control radius (antd gives large buttons borderRadiusLG, the card radius here)
        borderRadiusLG: control,
        borderRadiusSM: Math.min(control, inner),
      },
      Input: {
        borderRadiusLG: control,
        paddingInline: 12,
        colorBgContainer: s.inset,
        colorBorder: 'transparent',
        hoverBorderColor: 'transparent',
        activeBorderColor: 'transparent',
        hoverBg: s.inset,
        activeBg: s.card,
        activeShadow: 'none',
        errorActiveShadow: 'none',
        warningActiveShadow: 'none',
      },
      InputNumber: {
        borderRadiusLG: control,
        paddingInline: 12,
        colorBgContainer: s.inset,
        colorBorder: 'transparent',
        hoverBorderColor: 'transparent',
        activeBorderColor: 'transparent',
        hoverBg: s.inset,
        activeBg: s.card,
        activeShadow: 'none',
        errorActiveShadow: 'none',
        warningActiveShadow: 'none',
        handleBg: 'transparent',
        handleBorderColor: s.line,
      },
      Select: {
        colorBgContainer: s.inset,
        selectorBg: s.inset,
        colorBorder: 'transparent',
        hoverBorderColor: 'transparent',
        activeBorderColor: 'transparent',
        activeOutlineColor: 'transparent',
        optionSelectedBg: d.accent,
        optionSelectedColor: d.accentInk,
        optionSelectedFontWeight: 500,
        optionActiveBg: d.tint,
        optionHeight: 36,
        optionPadding: '8px 12px',
        borderRadiusLG: r.panel,
        borderRadiusSM: panelInner,
        colorBgElevated: s.popover,
      },
      DatePicker: {
        colorBgContainer: s.inset,
        colorBorder: 'transparent',
        hoverBorderColor: 'transparent',
        activeBorderColor: 'transparent',
        hoverBg: s.inset,
        activeBg: s.card,
        activeShadow: 'none',
        errorActiveShadow: 'none',
        cellHoverBg: d.tint,
        cellActiveWithRangeBg: d.accent,
        borderRadiusLG: r.panel,
        colorBgElevated: s.popover,
      },
      Segmented: {
        trackBg: s.inset,
        trackPadding: 4,
        itemColor: s.ink,
        itemHoverColor: s.ink,
        itemHoverBg: s.card,
        itemActiveBg: s.card,
        itemSelectedBg: d.accent,
        itemSelectedColor: d.accentInk,
        borderRadius: control,
        borderRadiusSM: inner,
        borderRadiusLG: control,
        borderRadiusXS: inner,
      },
      Tabs: {
        inkBarColor: 'transparent',
        itemColor: s.ink,
        itemHoverColor: s.ink,
        itemActiveColor: s.ink,
        itemSelectedColor: d.accentInk,
        horizontalItemGutter: 0,
        horizontalItemPadding: '6px 12px',
        titleFontSize: 14,
      },
      Table: {
        colorBgContainer: s.inset,
        headerBg: 'transparent',
        headerColor: s.muted,
        headerSplitColor: 'transparent',
        borderColor: s.line,
        rowHoverBg: d.tint,
        rowSelectedBg: alpha(d.accent, d.dark ? 0.6 : 0.5),
        rowSelectedHoverBg: alpha(d.accent, d.dark ? 0.8 : 0.75),
        cellPaddingBlock: 16,
        cellPaddingInline: 16,
        headerBorderRadius: r.panel,
      },
      // only the Tag reads these four: they are the label colours of the status tags (fills and borders stay antd's)
      Tag: {
        defaultBg: s.inset,
        defaultColor: s.ink,
        colorSuccess: d.statusText.success,
        colorWarning: d.statusText.warning,
        colorError: d.statusText.error,
        colorInfo: d.statusText.info,
      },
      Switch: {
        handleSize: 16,
        trackHeight: 20,
        trackMinWidth: 36,
        trackPadding: 2,
        handleBg: WHITE,
        handleShadow: d.thumb,
        colorTextQuaternary: TRACK_STRONG,
        colorTextTertiary: d.trackStrongHover,
      },
      Slider: {
        railSize: 6,
        handleSize: 14,
        handleSizeHover: 14,
        handleLineWidth: 1,
        handleLineWidthHover: 1,
        railBg: d.track,
        railHoverBg: d.track,
        trackBg: d.P,
        trackHoverBg: d.P,
        handleColor: d.P,
        handleActiveColor: d.P,
        handleActiveOutlineColor: d.track,
        dotBorderColor: d.track,
        dotActiveBorderColor: d.P,
      },
      Checkbox: { colorBorder: TRACK_STRONG, borderRadiusSM: 4, colorBgContainer: 'transparent' },
      Radio: { colorBorder: TRACK_STRONG, colorBgContainer: 'transparent', radioSize: 16, dotSize: 6 },
      Progress: { remainingColor: d.track, defaultColor: d.P, lineBorderRadius: 999 },
      Modal: {
        contentBg: s.dialog,
        headerBg: 'transparent',
        footerBg: 'transparent',
        titleFontSize: 18,
        titleLineHeight: 28 / 18,
        borderRadiusLG: r.card,
      },
      Drawer: { colorBgElevated: s.card },
      Dropdown: { paddingBlock: 8, borderRadiusLG: r.panel, borderRadiusSM: panelInner, colorBgElevated: s.popover },
      Popover: { borderRadiusLG: r.panel, colorBgElevated: s.popover },
      Tooltip: {
        colorBgSpotlight: d.dark ? '#EDF1F7' : '#0F172A',
        colorTextLightSolid: d.dark ? '#0F172A' : WHITE,
        borderRadius: r.small,
        fontSize: 12,
        boxShadowSecondary: 'none',
      },
      Alert: { borderRadiusLG: r.panel },
      Avatar: { colorTextPlaceholder: d.accent, colorTextLightSolid: d.accentInk },
    },
  };
}

// ---------------------------------------------------------------------------------------------
// CSS variables for style.css (all keys always written, so a variant switch never leaves stale values)
// ---------------------------------------------------------------------------------------------
function varsOf(d: Design): Record<string, string> {
  const { s } = d;
  return {
    '--ds-f2-page': s.page,
    '--ds-f2-card': s.card,
    '--ds-f2-card-fill': s.cardFill,
    '--ds-f2-sidebar': s.sidebar,
    '--ds-f2-sidebar-fill': s.sidebarFill,
    '--ds-f2-blur': s.blur,
    '--ds-f2-popover': s.popover,
    '--ds-f2-dialog': s.dialog,
    '--ds-f2-inset': s.inset,
    '--ds-f2-field-lift': s.fieldLift,
    '--ds-f2-line': s.line,
    '--ds-f2-ink': s.ink,
    '--ds-f2-muted': s.muted,
    '--ds-f2-disabled': d.disabled,
    '--ds-f2-disabled-ink': d.disabledInk,
    '--ds-f2-mark-edge': TRACK_STRONG,
    '--ds-f2-track-strong': TRACK_STRONG,
    '--ds-f2-track-strong-hover': d.trackStrongHover,
    '--ds-f2-primary': d.P,
    '--ds-f2-on-primary': d.onP,
    '--ds-f2-grad': d.grad,
    '--ds-f2-grad-from': d.gradFrom,
    '--ds-f2-grad-to': d.gradTo,
    '--ds-f2-grad-ctl': d.gradCtl,
    '--ds-f2-grad-soft': d.gradSoft,
    '--ds-f2-accent': d.accent,
    '--ds-f2-accent-ink': d.accentInk,
    '--ds-f2-accent-text': d.accentText,
    '--ds-f2-ring': d.ring,
    '--ds-f2-focus-glow': d.focusGlow,
    '--ds-f2-tint': d.tint,
    '--ds-f2-tint-press': d.tintPress,
    '--ds-f2-track': d.track,
    '--ds-f2-error': d.error,
    '--ds-f2-danger': d.danger,
    '--ds-f2-danger-text': d.dangerText,
    '--ds-f2-negative-soft': NEGATIVE_SOFT[d.dark ? 'dark' : 'light'],
    '--ds-f2-sh-xs': d.sh.xs,
    '--ds-f2-sh-sm': d.sh.sm,
    '--ds-f2-sh-md': d.sh.md,
    '--ds-f2-sh-lg': d.sh.lg,
    '--ds-f2-sh-xl': d.sh.xl,
    '--ds-f2-card-rest': d.cardRest,
    '--ds-f2-card-hover': d.cardHover,
    '--ds-f2-high': d.high,
    '--ds-f2-overlay': d.overlay,
    '--ds-f2-drawer': d.drawer,
    '--ds-f2-ctl-hover': d.ctlHover,
    '--ds-f2-lift-edge': d.liftEdge,
    '--ds-f2-rim': d.rim,
    '--ds-f2-hl': d.hl,
    '--ds-f2-hl-hover': d.hlHover,
    '--ds-f2-press': d.press,
    '--ds-f2-press-mask': d.pressMask,
    '--ds-f2-mark-hover': d.markHover,
    '--ds-f2-well': d.well,
    '--ds-f2-thumb': d.thumb,
    '--ds-f2-thumb-hover': d.thumbHover,
    '--ds-f2-glow': d.glow.primary,
    '--ds-f2-glow-hover': d.glow.hover,
    '--ds-f2-glow-chip': d.glow.chip,
    '--ds-f2-glow-nav': d.glow.nav,
    '--ds-f2-glow-nav-hover': d.glow.navHover,
    '--ds-f2-canvas-glows': d.canvasGlows,
  };
}

const style: StyleModule = {
  id: 'flat-2',
  name: 'Flat 2.0',
  variants: [
    {
      key: 'effects',
      label: 'Effects',
      options: [
        { value: 'balanced', label: 'Balanced' },
        { value: 'bright', label: 'Bright' },
        { value: 'vivid', label: 'Vivid' },
      ],
      default: 'balanced',
    },
    {
      key: 'grey',
      label: 'Grey',
      options: [
        { value: 'neutral', label: 'Neutral' },
        { value: 'brand', label: 'Brand' },
      ],
      default: 'neutral',
    },
    GAP_SETTING,
    RADIUS_SETTING,
  ],
  brandPolicy: {
    primary: true,
    secondary: 'allowed',
    palette: 'allowed',
    bodyFont: true,
    headingFont: true,
    pastel: 'ink-label',
    minAccentContrast: 3,
  },
  header: 'surface',
  fonts: { body: 'Geist Variable', mono: 'Geist Mono Variable' },
  theme: (ctx) => themeOf(ctx, derive(ctx)),
  cssVars: (ctx) => varsOf(derive(ctx)),
};

export default style;
