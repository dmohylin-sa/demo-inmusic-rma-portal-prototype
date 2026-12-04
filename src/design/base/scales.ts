// Shared settings that several styles offer: Radius (7 steps) and Gap (S / M / L).
// A style lists RADIUS_SETTING and / or GAP_SETTING in its variants to offer them.
// Values follow the design kit: radius columns are card | panel | control | small,
// step 3 is the default; gap is the space between cards.

import type { VariantSetting } from './types';

export type RadiusStep = { card: number; panel: number; control: number; small: number };

/** control = 999 means pill controls. */
export const RADIUS_STEPS: Record<string, RadiusStep> = {
  '1': { card: 24, panel: 16, control: 999, small: 8 },
  '2': { card: 24, panel: 16, control: 16, small: 8 },
  '3': { card: 24, panel: 16, control: 12, small: 8 },
  '4': { card: 20, panel: 12, control: 8, small: 8 },
  '5': { card: 16, panel: 8, control: 8, small: 8 },
  '6': { card: 12, panel: 8, control: 8, small: 8 },
  '7': { card: 8, panel: 8, control: 8, small: 8 },
};

export const RADIUS_SETTING: VariantSetting = {
  key: 'radius',
  label: 'Radius',
  options: [
    { value: '1', label: '1 - pill controls' },
    { value: '2', label: '2 - 24 / 16 / 16' },
    { value: '3', label: '3 - 24 / 16 / 12 (default)' },
    { value: '4', label: '4 - 20 / 12 / 8' },
    { value: '5', label: '5 - 16 / 8 / 8' },
    { value: '6', label: '6 - 12 / 8 / 8' },
    { value: '7', label: '7 - 8 everywhere' },
  ],
  default: '3',
};

export const GAP_PX: Record<string, number> = { s: 8, m: 12, l: 16 };

export const GAP_SETTING: VariantSetting = {
  key: 'gap',
  label: 'Gap',
  options: [
    { value: 's', label: 'S - 8 px' },
    { value: 'm', label: 'M - 12 px' },
    { value: 'l', label: 'L - 16 px' },
  ],
  default: 's',
};

export function radiusOf(variants: Record<string, string>): RadiusStep {
  return RADIUS_STEPS[variants.radius ?? '3'] ?? RADIUS_STEPS['3'];
}

/** Space between cards in px. The Default look (no Gap setting) uses 16. */
export function gapOf(variants: Record<string, string>, fallback = 16): number {
  return variants.gap ? (GAP_PX[variants.gap] ?? fallback) : fallback;
}

/**
 * antd tokens for a radius step: controls (Button, Input, Select) read borderRadius,
 * cards and modals read borderRadiusLG, tags and small parts read borderRadiusSM.
 * A pill step (999) caps the control radius per component in the style's theme.
 */
export function radiusTokens(step: RadiusStep) {
  return {
    borderRadius: step.control === 999 ? 999 : step.control,
    borderRadiusLG: step.card,
    borderRadiusSM: step.small,
    borderRadiusXS: Math.min(step.small, 4),
    borderRadiusOuter: step.small,
  };
}

/** CSS variables for a radius step and a gap (read by base and style CSS). */
export function radiusVars(step: RadiusStep, gap: number): Record<string, string> {
  return {
    '--ds-radius-card': `${step.card}px`,
    '--ds-radius-panel': `${step.panel}px`,
    '--ds-radius-control': step.control === 999 ? '999px' : `${step.control}px`,
    '--ds-radius-small': `${step.small}px`,
    '--ds-gap': `${gap}px`,
  };
}
