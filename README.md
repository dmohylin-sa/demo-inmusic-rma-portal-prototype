# inMusic RMA & Support Portal - clickable prototype

Front-end concept prototype built from the Geniusee WBS (`[InMusic] WBS & Estimation from Geniusee.xlsx`) and the
client's scoping document. It shows what each role can see and do. All accounts, people, tickets and RMAs are
fictional sample data. Integrations (Freshdesk, couriers, SAP Business One) are simulated.

## Open it

- **No install:** double-click `../inMusic-RMA-Portal-Prototype.html` (one self-contained file, works offline).
- **Dev mode:** `npm install` then `npm run dev`.
- **Rebuild the single file:** `npm run build`, then copy `dist/index.html` to `../inMusic-RMA-Portal-Prototype.html`.

## Demo accounts (password `demo1234`)

| Role | Person | What to try |
|---|---|---|
| Retail Partner | Emma Clarke, Harmony Music Store | New RMA (single or bulk CSV), My RMAs, Contact Support, product library |
| Distribution Partner | Kenji Mori, Pacific Rim Audio | Product library, compliance downloads; "Request an RMA" is blocked by rule |
| CX Agent | Olivia Bennett | Approval queue, RMA lookup and edits, PROFORMA contacts, alerts and hand-offs |
| Warehouse Goods-In | Marcus Reid, Reno | Scan and receive, verify the unit, book a location, assign a technician |
| Service Technician | Jordan Lee, Reno | Jobs waiting, repair clock, parts and faults, isolation, estimate, complete or replace / credit |
| Service Technician (3P) | Lotte Janssens, BENELUX | Same role, limited to jobs routed to the BENELUX centre |
| Super Admin | Daniel Brooks | Users, roles, product database with costs and DNR, centres, rules, fields, login audit |
| Department Admin / Manager (Phase 2) | Priya Shah | Operations dashboard, custom export, repair-vs-credit margin |

The **Demo** menu in the header holds the demo tools: **Switch role** to jump between people (also on the "Signed in
as" line of every screen), **Demo guide** for a step-by-step walkthrough, the role matrix and the WBS coverage table,
and **WBS notes on screens**, which toggles the story chips and the estimate notes (off by default). State is shared across roles and kept in this browser;
**Reset demo data** (Demo menu or sign-in page) restores it.

## End-to-end walkthrough

1. Retailer raises an RMA - the rules engine auto-approves it or sends it to the queue.
2. CX agent approves or declines it from the queue (RMA number, PDF with QR code and barcode, email).
3. Goods-in scans it, checks it against the request (a mismatch alerts CX), books a location, assigns a tech.
4. Technician starts the repair clock, logs parts / labour / faults, and completes it or switches to replace / credit.
5. CX processes replace / credit hand-offs (manual in the MVP; SAP B1 automation is Phase 2).
6. Retailer sees the outcome in My RMAs (B2B fields only, never internal notes).

## Stack

Vite 8 + React 19 + Ant Design 6, `react-router` (HashRouter), single-file build via `vite-plugin-singlefile`.

The look comes from the design layer in `src/design` (installed by the global-demo-app-creation skill): the
**Flat 2.0** style (Balanced effects, Neutral grey, 8px gap, radius step 3) with the Geniusee brand (accent
#695EFE, chart palette, Raleway). Fonts are bundled from the skill in `src/design/fonts` (Raleway, Geist Mono), so no
font package is installed and a font on the viewer's computer never replaces them. Settings, brand and the default mode
live in `src/design/design.config.ts`;
**Dark mode** in the account menu switches light and dark. Pages never hardcode colours: `src/theme.js` maps
colour roles (`G.ink`, `G.accent`, `G.posText`, ...) to CSS variables, and `src/styles.css` holds only the
prototype's own classes. Do not edit `src/design/base` or `src/design/styles` for one screen.

Layout follows the designer's readability standard (`references/ux-layout.md` in the skill): a sidebar pinned to the
screen edge from the top to the bottom with the logo in its top row (`nav: 'pinned'`, as every role's menu is grouped;
the logo is also the favicon), three header controls right of it (Demo, notifications, account; on a phone a menu
button opens the sidebar and the logo moves into the header), one kind of block per row with different kinds stacked, the
primary chart at full width and one colour per chart, every status count as a two-tier tile (label and number on
top, colour bar below) with measures in their own row, one accent per tile row, tables that fit their card on a
1440 px screen (secondary columns appear from 1600 px), queue reasons as text lines rather than tags, list filters
behind one Filter button, and detail pages with the record first and its activity, files and notes below it.

Behaviour follows the skill's behaviour standard (`references/ux-behaviour.md`), built from Nielsen's 10 usability
heuristics (NN/g) and Danny Sapio's "10 Behavior Patterns for UX Design" (UX Collective):
- **Feedback and safe exploration:** every action ends in a message that names the RMA and the outcome. Routine
  reversible actions (mark a discrepancy reviewed, mark all of them reviewed, mark a hand-off processed in the ERP,
  pick up a job, remove a unit, clear a draft) run at once with **Undo**; customer-facing or costly ones still
  confirm. List tabs, search and filters survive opening a record and going Back.
- **Keep it for later:** a half-filled **New RMA request** is kept as a draft and restored (with Start over). Any RMA
  can be starred with **Follow up**; starred RMAs get a Follow-up tab in the RMA list and a star in the table. The
  retailer and CX dashboards open with **Pick up where you left off** (the draft and the follow-ups).
- **Repeated work and social proof:** CX notes have **Use a template** (the four usual replies, with how often
  colleagues used each this month). The technician's fault picker shows the faults most found on that model in earlier
  repairs, one click to add (fictional history plus the demo's own RMAs).
- **Errors and help:** goods-in validation errors show at the field; a disabled button says why in a tooltip; optional
  form fields are marked.
- **Orientation:** the browser tab names the page or the RMA; `/` jumps to the page's search field. Estimate notes
  (WBS chips, open scope questions, "not estimated" remarks) are off by default and appear with **WBS notes on
  screens** in the Demo menu.

Key folders: `src/data` (roles, statuses, WBS map, sample data), `src/lib` (serial
decoder, rules engine, CSV, barcode), `src/store` (shared state and actions), `src/pages` (one folder per area).
