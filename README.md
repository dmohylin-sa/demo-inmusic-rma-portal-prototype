# inMusic RMA & Support Portal - clickable prototype (v2)

A front-end concept of the portal, rebuilt from scratch from the Geniusee WBS of 2 December (46 stories,
`Copy of v2 [Dec 2 updated version] with rates [InMusic] WBS & Estimation from Geniusee.xlsx`) and the client's scoping
document. It shows what each role sees and does, end to end. Every person, company, ticket and RMA is fictional.
Integrations (Microsoft Entra ID, Freshdesk, the courier, Azure AI, SAP Business One) are simulated in the browser.

Live demo: https://dmohylin-sa.github.io/demo-inmusic-rma-portal-prototype/ (demo login: any valid email and the
password `geniusee`, then the portal's own sign-in).

## Open it

- `npm install`, then `npm run dev`.
- `npm run build` writes one self-contained `dist/index.html` that opens by double-click.

## Demo accounts

Pick a person on the sign-in page. inMusic staff sign in with company SSO; partners with the password `demo1234` and
the code `246810`.

| Role | Person | What to try |
|---|---|---|
| Retail Partner | Emma Clarke, Harmony Music Store | New RMA request (single or several units, AI check of the receipt), bulk CSV, My RMAs, product library, My reports |
| Distribution Partner | Kenji Mori, Pacific Rim Audio | Product library and marketing files; no RMAs to inMusic |
| CX Agent | Olivia Bennett | Approval queue, RMA lookup and corrections, notes to Freshdesk, alerts and hand-offs, PROFORMA contacts |
| Warehouse Goods-In | Marcus Reid, Reno | Scan a parcel, check the unit against the request, book a location and a technician |
| Service Technician | Jordan Lee, Reno | Jobs waiting, repair clock, parts, faults, outcome; internal jobs; engineering library |
| Service Technician (3P) | Lotte Janssens, BENELUX | The same, limited to jobs routed to the BENELUX centre |
| Department Admin - Service | Priya Shah | Department dashboard, operations, repair or credit, report export |
| Department Admin - Compliance | Hannah Weber | Embargo dates, recall notices, compliance files, activity log (Phase 2) |
| Super Admin | Daniel Brooks | Everything, plus users, partner organisations, roles, centres, RMA fields, SAP data, sign-in log |

## Demo controls

- **MVP / MVP + Phase 2** in the header: Phase 2 screens and parts appear with the second option; Future-phase items
  appear only as marked, read-only previews.
- **Demo** menu: switch role, presenter notes, WBS coverage, reset demo data.
- **Presenter notes** (key P): the WBS stories behind the screen on show. WBS references never appear on client screens.
- `/` jumps to the page's search field. Changes are kept in this browser; Reset demo data restores the sample data.

## How it is built

Vite + React 19 + Ant Design 6 + TypeScript, `react-router` (HashRouter), Recharts, a single-file build. The look comes
from the design layer in `src/design`, installed by the `global-demo-app-creation-skill`: the **Flat 2.0** style
(Balanced effects, Grey Brand, 8 px gap, radius step 3) wearing the **inMusic** brand taken from inmusicbrands.com
(accent #FF7700, Inter for text, Roboto for headings, the inMusic wordmark). Layout follows the skill's readability
standard (`references/ux-layout.md`) and behaviour its behaviour standard (`references/ux-behaviour.md`: NN/g usability
heuristics and Tidwell's behaviour patterns). `BUILDING.md` has the conventions for adding a screen.

Key folders: `src/data` (types, constants, sample data, the WBS map), `src/lib` (serial decoder, request rules, AI
receipt check, CSV, barcode), `src/store` (state and actions, access scope, drafts, view state), `src/shell` (sidebar,
header, presenter panel), `src/components`, `src/pages` (one folder per area), `src/demo-login` (the public demo gate).
