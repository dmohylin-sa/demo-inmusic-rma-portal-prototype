// Small colour helpers for the base, the brand resolver and the style modules.
// Hex in, hex out. Contrast uses the WCAG 2 relative-luminance formula.

type RGB = { r: number; g: number; b: number };

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function isHex(value: unknown): value is string {
  return typeof value === 'string' && HEX.test(value.trim());
}

export function toRgb(hex: string): RGB {
  let h = hex.trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function toHex({ r, g, b }: RGB): string {
  const c = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

/** Mix a toward b by t (0 = a, 1 = b). */
export function mix(a: string, b: string, t: number): string {
  const x = toRgb(a);
  const y = toRgb(b);
  return toHex({ r: x.r + (y.r - x.r) * t, g: x.g + (y.g - x.g) * t, b: x.b + (y.b - x.b) * t });
}

export const lighten = (hex: string, t: number) => mix(hex, '#FFFFFF', t);
export const darken = (hex: string, t: number) => mix(hex, '#000000', t);

/** rgba() string from a hex and an alpha. */
export function alpha(hex: string, a: number): string {
  const { r, g, b } = toRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export function luminance(hex: string): number {
  const { r, g, b } = toRgb(hex);
  const ch = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** White or ink, whichever reads better on the fill (white wins when it reaches 4.5:1). */
export function readableOn(fill: string, ink = '#141414'): string {
  return contrast('#FFFFFF', fill) >= 4.5 ? '#FFFFFF' : ink;
}

/** Darken (on a light surface) or lighten (on a dark one) until the colour reaches `min` against `surface`. */
export function ensureContrast(color: string, surface: string, min: number): string {
  if (contrast(color, surface) >= min) return color;
  const towards = luminance(surface) > 0.5 ? '#000000' : '#FFFFFF';
  for (let t = 0.04; t <= 1; t += 0.04) {
    const next = mix(color, towards, t);
    if (contrast(next, surface) >= min) return next;
  }
  return towards;
}

// ---- HSL, for hue shifts (gradients, glass grounds, categorical tones) ----

export function toHsl(hex: string): { h: number; s: number; l: number } {
  const { r, g, b } = toRgb(hex);
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  h *= 60;
  return { h, s, l };
}

export function fromHsl(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x] : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x];
  return toHex({ r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 });
}

/** Rotate the hue by `deg` degrees, keeping saturation and lightness. */
export function shiftHue(hex: string, deg: number): string {
  const { h, s, l } = toHsl(hex);
  return fromHsl(h + deg, s, l);
}
