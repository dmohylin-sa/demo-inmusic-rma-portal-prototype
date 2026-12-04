// Colour roles for page code. The look comes from the design layer (src/design: Flat 2.0 with the
// Geniusee brand), so every value here is a CSS variable, never a hex: pages then follow the style,
// the brand and light / dark mode. --ant-* variables are set by antd inside <App>; --ds-* variables
// are set on <html> by the DesignProvider (--ds-cat-N is the categorical chart series).
// Palette, fonts and settings live in src/design/design.config.ts.

const v = (name) => `var(--ant-${name})`;

export const G = {
  // text
  ink: v('color-text-heading'),
  ink2: v('color-text-secondary'),
  ink3: v('color-text-tertiary'),
  muted: v('color-text-quaternary'),
  // surfaces and plates
  bg: v('color-bg-container'),
  bg2: v('color-fill-tertiary'),
  bgMuted: v('color-fill-secondary'),
  bg3: v('color-border'),
  border: v('color-border-secondary'),
  // accent (the brand primary) - accentPressed is the accent as small text, contrast-checked
  accent: v('color-primary'),
  accentHover: v('color-primary-hover'),
  accentPressed: v('color-link'),
  accentMuted: v('color-primary-bg'),
  // Geniusee second colour and highlight yellow: chart / highlight only, never text
  pink: 'var(--ds-cat-2)',
  yellow: 'var(--ds-cat-3)',
  yellowMuted: 'color-mix(in srgb, var(--ds-cat-3) 32%, var(--ant-color-bg-container))',
  // status
  pos: v('color-success'),
  // antd's success / warning text tokens equal the light base hues (under 3:1 on white), so text
  // shades are mixed toward the heading ink: darker in light mode, lighter in dark mode.
  posText: 'color-mix(in srgb, var(--ant-color-success) 60%, var(--ant-color-text-heading))',
  posMuted: v('color-success-bg'),
  warn: v('color-warning'),
  warnPressed: 'color-mix(in srgb, var(--ant-color-warning) 55%, var(--ant-color-text-heading))',
  warnMuted: v('color-warning-bg'),
  neg: v('color-error'),
  negPressed: v('color-error-text'),
  negMuted: v('color-error-bg'),
  infoMuted: v('color-info-bg'),
  // label on an accent fill
  onAccent: 'var(--ds-on-primary, #fff)',
};

// Ordered categorical series for charts (the brand palette, resolved by the design layer).
export const SERIES = [1, 2, 3, 4, 5, 6].map((i) => `var(--ds-cat-${i})`);
