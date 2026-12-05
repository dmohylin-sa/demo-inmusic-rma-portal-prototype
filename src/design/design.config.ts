// Written by global-demo-app-creation-skill. Edit freely: settings and brand live here.
// Style: Flat 2.0. To switch style, run the skill's install script again.
import type { DesignConfig } from './base/types';
import style from './styles/flat-2/style';
import './styles/flat-2/style.css';
// Fonts come from the skill (src/design/fonts): Raleway for the Geniusee brand, Geist Mono for codes and serials.
// Flat 2.0's Geist is not imported: the brand replaces it for body and headings.
import './fonts/geist-mono/geist-mono.css';
import './fonts/raleway/raleway.css';

export const design: DesignConfig = {
  style: style,
  variants: {"effects":"balanced","grey":"neutral","gap":"s","radius":"3"},
  brand: {
    "name": "inMusic Service Portal",
    "mark": "iM",
    "primary": "#695EFE",
    "secondary": "#FF6AF8",
    "palette": [
      "#FFDD2C",
      "#7E7EA6",
      "#4C3EFE",
      "#C7C6EC"
    ],
    "fontFamily": "Raleway",
    "headingFontFamily": "Raleway"
  },
  defaultMode: 'light',
  // 'pinned' when the nav has more than 7 items, group headings or submenus (references/ux-layout.md UX8).
  nav: 'pinned',
};
