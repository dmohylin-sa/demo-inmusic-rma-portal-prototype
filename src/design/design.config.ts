// Written by global-demo-app-creation-skill. Edit freely: settings and brand live here.
// Style: Flat 2.0. To switch style, run the skill's install script again.
import type { DesignConfig } from './base/types';
import style from './styles/flat-2/style';
import './styles/flat-2/style.css';
import './fonts/geist-mono/geist-mono.css';
import '@fontsource-variable/inter';
import '@fontsource-variable/roboto';
// The inMusic wordmark, inlined by the build so the favicon works from any path and in the single file.
import logoUrl from '../brand/inmusic-logo.svg';

export const design: DesignConfig = {
  style: style,
  variants: {"effects":"balanced","grey":"brand","gap":"s","radius":"3"},
  brand: {
    "name": "inMusic Service Portal",
    "mark": "iM",
    "primary": "#FF7700",
    "secondary": "#1A1A1A",
    "palette": [
      "#7A7A7A",
      "#C9C9C9"
    ],
    "fontFamily": "Inter",
    "headingFontFamily": "Roboto",
    "logo": logoUrl
  },
  defaultMode: 'light',
  // 'pinned' when the nav has more than 7 items, group headings or submenus (references/ux-layout.md UX8).
  nav: 'pinned',
};
