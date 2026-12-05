---
id: flat-2
name: Flat 2.0
order: 2
summary: Flat structure with disciplined depth - soft Material-2 shadows, a 135deg accent gradient and glows only on what matters.
best_for: SaaS dashboards, admin and back-office tools, fintech and analytics, B2B products that want more character than Flat
avoid_for: strictly minimal brands (use Flat), reading-first or print-like pages, glass, soft-UI or brutalist identities
variants: effects (balanced | bright | vivid); grey (neutral | brand); gap (s | m | l); radius (1-7, default 3)
fonts: Geist, Geist Mono
fonts_files: geist, geist-mono
source: g-agent-kit shadcn-studio-design/guidelines/flat-2.md, tokens/flat-2.css, tokens/variants/flat-2-vivid.css
---

# Flat 2.0

Flat's tone-separated structure and familiar UX with three tokenized grants on top: gradients,
glows and shadows. The effects change the look, never the interaction model. When in doubt, render it flat.

## How it looks
- Grey canvas (#F4F5F7 light, charcoal #0F1114 dark) with white cards that have no border and rest on a soft `sm` shadow; a clickable card lifts to `md`.
- One loud accent gradient (135deg, in oklab, with a 1px lit top edge) on exactly three kinds: the page primary button, the active nav item and the checked chip (`CheckableTag`, for example inside the Filter drawer). Only the primary button and the active nav item glow.
- Place rule: a control on the canvas is a raised white plate (sm shadow); the same control on a card, in a dialog or in the sidebar is a flat grey plate.
- Hover is EITHER a lift (1px up + one shadow step) for controls and cards, OR a cool brand tint for rows, menu items, tabs and fields in a card. Never both.
- The sidebar floats as a card (radius 24, `md` shadow) 16px from the top and 24px from the edge, with the brand on top. A dense nav (`nav: 'pinned'`) makes it a panel on the screen edge, top to bottom, in the sidebar tone with the `sm` shadow. The header sits on the canvas with no bar.
- Dark mode: a charcoal ladder (page < card < inset), cards on a 1px top light plus a contact shadow, menus and dialogs lifted one tone, glows that read as light.

## Settings
- **Effects** - `balanced` (default): the reference look. `bright`: deeper card shadows with a top rim, shadow ink tinted 30% with the primary, a 160deg loud pair with a deeper end (+12deg hue), stronger nav and primary glows, a soft focus glow, the muted ink one step darker. `vivid`: the same at the strong end (42% tint, +16deg, the strongest glows).
- **Grey** - `neutral` (default): pure neutral greys and no canvas glows. `brand`: page, plates and lines take a 2.5% trace of the primary, two very soft accent glows sit in the canvas corners (one fixed layer), and dark mode uses the deep "Aurora" ground with 80% card tiles and a 24px backdrop blur.
- **Gap** - space between cards: S 8 (default), M 12, L 16. Use `gap` from `useDesign()` for Row gutters.
- **Radius** - card / panel / control: step 3 (24 / 16 / 12, default) to step 7 (8 everywhere); step 1 makes controls pills. Small parts stay 8, pills and circles never change.

## Client brand
- Takes the client primary as the accent, and puts it only into effects and selection: the loud gradient (3 kinds), the control pair (checkbox, radio, switch, slider, progress, current step), glows, the soft selected tint (segment, tab), the row hover tint, tracks, links and the focus ring. Canvas glows only with Grey Brand.
- Locked: the neutral surfaces (page, cards, sidebar, header, table well, lines), the shadow ink (neutral in Balanced), the white lit edges, the gradient angle and mix ratios, radius, spacing, motion and the effect budget.
- A second brand colour and a palette are accepted for charts and categorical tags; brand 2 stays matte (never in a gradient, no lit edge, no glow).
- Body and heading fonts may be replaced by the client's; keep weights 400 / 500 / 600, buttons at 500, caps only for small service labels.
- Pastel / very light primary: it keeps its colour and takes a dark ink label; the gradient keeps its light end. A mid-tone primary whose white label is under 4.5:1 is darkened until white reads 4.5:1, and the gradient start is clamped to OKLCH L 0.56 so every point keeps 4.5:1.
- Very dark primary: the dark-mode deep end stays at L 0.48 or more and dark glows are lifted to L 0.62, so the accent still reads on the charcoal ground. An accent under 3:1 on white is darkened in light mode.

## Building pages in this style
- Page shell: canvas, sidebar, header on the canvas. The sidebar floats as a card for a light nav and is pinned to the edge for a dense one (`nav: 'pinned'`, references/ux-layout.md UX8). Keep `html`, `#root` and every full-height wrapper transparent, or the Grey Brand canvas glows are hidden.
- Group content in cards 8 apart (`gap`), padding 24 (16 on phone). Never put a raised card inside a raised card; inside a card, use the inset grey plate or dividers.
- A table lives in a card: title zone at the top, rows in the inset well 8px from the card edges, caps 10px column heads, 1px row dividers, no zebra, numbers in tabular figures.
- Spend the budget on the first viewport: at most 3 loud gradient kinds and 2 glows. The hero band is a loud moment; then use plain or inverse buttons on it. A primary inside a card, dialog or drawer has the gradient and the lit edge but no glow.
- KPI tiles are cards: a 12px caps label, a 32px SemiBold tabular value, a muted note.
- Status is never colour alone: tags carry a label; glows never carry meaning.

## Signature rules
1. S1 canvas glows: with Grey Brand, two soft accent glows sit in the canvas corners on one fixed layer behind the page.
2. S2 place shadows: a control on the canvas is raised (sm, chips xs) and steps up one on hover; on a card it has no resting shadow.
3. S3 glow budget: only the page primary and the active nav item glow; the selected chip and a primary in a card or overlay do not. The nav glow is tight (negative spread), sits under the item, fits the 16px room the menu gives it and keeps its size on hover: hover only brightens the lit edge.
4. S4 lit edge: every accent fill carries a 1px white top edge at rest, a brighter edge running round it on hover.
5. S5 sidebar: with a light nav the desktop sidebar floats as a card with the md shadow; with `nav: 'pinned'` it is a full-height panel on the screen edge (sm shadow, no float). The header band is the canvas tone.
6. S6 marks under edge: a checked checkbox, radio, switch and the current step paint the control pair under their own edge.
7. S7 soft current: the segment, tab and toggle that is on take the soft accent gradient with the accent ink label.
8. S8 deeper danger: the destructive button rests one step deeper than the base red.
9. S9 thumbs and wells: switch and slider thumbs are raised white objects; the off switch and every track are recessed wells.
10. S10 data ends: progress and track fills end round; chart bars stay solid (no gradient on data).
11. S11 card hover lift: a clickable card keeps its surface on hover and only lifts one shadow step.
12. S12 control hover lift: a standalone control lifts with no fill step; pressed drops the lift and sinks into an inset shadow.

## Don't
- No effect value outside the style tokens: no inline gradients, glows or shadows in pages.
- No gradient angle other than 135deg (160deg in Bright / Vivid), no sRGB "gray dead zone" pairs, no radial gradient except glows.
- No fourth loud gradient kind or third glow on the first viewport without a reason; no glow under body text or as the only signifier.
- No coloured shadows in Balanced, no neutral grey glows.
- No border on a resting card or field; never border plus shadow on a resting card.
- No resting shadow on controls inside cards; never a tint and a lift on the same hover; nav items never lift, so the active item's glow never grows on hover.
- No nav glow wider than the menu's room: the menu is a scroll box and clips, and a clipped glow shows as a hard-edged slab under the item.
- No gradient on chart bars, wide bands (selected rows) or chat bubbles; no body text on the loud gradient; no gradient-filled text below display size.
- No glass, blur or texture (the Grey Brand dark card blur is the one exception); disabled never uses opacity; no zebra rows.
