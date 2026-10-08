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

Use **Switch role** in the header to jump between people, and **Demo guide** for a step-by-step walkthrough, the
role matrix and the WBS coverage table. **WBS notes** toggles the story chips shown on every screen.
State is shared across roles and kept in this browser; **Reset demo data** (user menu or sign-in page) restores it.

## End-to-end walkthrough

1. Retailer raises an RMA - the rules engine auto-approves it or sends it to the queue.
2. CX agent approves or declines it from the queue (RMA number, PDF with QR code and barcode, email).
3. Goods-in scans it, checks it against the request (a mismatch alerts CX), books a location, assigns a tech.
4. Technician starts the repair clock, logs parts / labour / faults, and completes it or switches to replace / credit.
5. CX processes replace / credit hand-offs (manual in the MVP; SAP B1 automation is Phase 2).
6. Retailer sees the outcome in My RMAs (B2B fields only, never internal notes).

## Stack

Vite + React 18 + Ant Design 5, Geniusee design tokens (`src/theme.js`), HashRouter, single-file build via
`vite-plugin-singlefile`. Key folders: `src/data` (roles, statuses, WBS map, sample data), `src/lib` (serial
decoder, rules engine, CSV, barcode), `src/store` (shared state and actions), `src/pages` (one folder per area).
