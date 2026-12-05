# Building screens in this app

The inMusic RMA & Support Portal demo, rebuilt from the Dec 2 v2 WBS (46 stories) with the
`global-demo-app-creation-skill`: React 19 + Ant Design 6 + TypeScript strict, Vite, style **Flat 2.0** (Balanced,
Grey Brand, gap S, radius 3), light mode, **inMusic brand** (accent #FF7700, Inter body, Roboto headings, the inMusic
wordmark). All data is invented sample data.

## Read before writing a screen

1. `~/.claude/skills/global-demo-app-creation-skill/references/ux-layout.md` - where things go (UX1-UX15) and its checklist.
2. `~/.claude/skills/global-demo-app-creation-skill/references/ux-behaviour.md` - how it behaves (B1-B13) and its checklist.
3. `src/design/styles/flat-2/STYLE.md` - "Building pages in this style", "Signature rules", "Don't".
4. `~/.claude/skills/global-demo-app-creation-skill/references/antd-v6.md` - v6 API (no v5 habits). For any prop you are
   unsure of: `node ~/.claude/skills/global-demo-app-creation-skill/scripts/antd-props.mjs <Component> --project .`
5. `src/data/types.ts` (the model), `src/data/constants.ts`, `src/data/seed.ts` (the sample data), `src/store/*`.

## What exists (use it, do not rebuild it)

- **Store** `useStore()` from `src/store/StoreContext.tsx`: `db` (all data), `me` (signed-in user), selectors
  (`rmas()` = RMAs this person may see, `products()`, `rmaById`, `productById`, `userById`, `orgById`, `centreById`,
  `myNotifications`) and every action (submitRma, approveRma, declineRma, amendRma, setStatus, addNote, addMedia,
  receiveRma, verifyRma, assignRma, reviewDiscrepancy, saveService, sendEstimate, completeRepair, switchOutcome,
  processHandoff, createInternalJob, createProforma, toggleFollow, createUser, setUserActive, updateUser, createOrg,
  updateOrg, addField, updateField, updateCentre, updateProduct, addProductFile, removeProductFile, createProduct,
  sapSyncNow, markRead, markAllRead). Read the file for the signatures. Never edit the store; if you need an action
  that is missing, say so in your report.
- **Scope** `src/store/scope.ts`: `visibleRmas`, `visibleProducts`, `visibleFiles`, `seesCosts`, `canManageFile`,
  `canEditProduct`, `isPartner`, `isThirdParty`, `isEmbargoed`, `orgOf`, `centresOf`. Costs, prices and vendor data
  only where `seesCosts(me)`.
- **Delivery scope** `useUi()` from `src/store/UiContext.tsx`: `scope` ('mvp' | 'p2'), `inScope(phase)`. Wrap Phase 2
  parts in `<InScope phase="Phase 2">`; show Future items only through `<FuturePreview title row>` (it renders nothing
  in MVP mode and is never clickable).
- **Components** `src/components/common.tsx`: `PageHeader` (title, desc, extra = the page action top right, back link),
  `RmaStatus`, `SerialText` (hover shows the manufacture date), `DaysHeat`, `Kv`, `ProductThumb`, `ProductCell`,
  `PhasePill`, `InScope`, `FuturePreview`, `EmptyState`, `FieldError`, `FieldLabel`.
  `src/components/rma.tsx`: `RmaTable`, `FollowButton`, `NotesPanel`, `ActivityFeed`, `RmaRail`,
  `RmaDocumentModal` (PDF with QR + barcode, courier label), `MediaStrip`, `Barcode`, `QrImg`.
  `src/components/ParkedWork.tsx` (the unfinished request and follow-ups, for dashboards).
  `src/components/useUndo.tsx`: `const undo = useUndo(); undo('RMA-US-1 picked up', () => assignRma(...))`.
  Design layer (`src/design/base/components/`): `StatusCount`, `MetricCard`, `StageRail`, `FilterDrawer`, `BarList`,
  `StatusTag`, `useDesign()` (gives `gap`).
- **Lists** keep their tab, search and filters across Back: `useViewState(key, initial, override?)` from
  `src/store/useViewState.ts`.
- **Drafts** `src/store/rmaDraft.ts` (`readDraft`, `writeDraft`, `clearDraft`).
- **Helpers** `src/lib/format.ts` (dates, money, plural), `serial.ts`, `rules.ts` (evaluateRequest, checkPop,
  warrantyFor, territoryOf, centreForCountry), `csv.ts` (parseCsv, toCsv, downloadText, BULK_TEMPLATE_HEADER).
- **Classes** in `src/app.css`: `small`, `muted`, `nowrap`, `ellipsis`, `mono`, `copy`, `reason-list`, `clickable-row`,
  `media-tile`. Page-only CSS goes into `src/app.css` under a comment with the page name.

## Rules

- Colours only from tokens: antd props, `var(--ant-...)`, `var(--ds-...)` (charts: `var(--ds-cat-1)` ... `-8`). No hex.
- Plain, client-facing words. **No WBS rows, story names, estimate notes or "Phase 2 in the WBS" text on screens**:
  the presenter panel (key P) shows those. A Phase 2 part shows only its `PhasePill`.
- Every action ends in `message.success` naming the object and outcome (`RMA-US-104590 approved`). Routine reversible
  actions use `useUndo`; only irreversible or costly ones confirm (`modal.confirm` with a verb `okText`, naming the
  object and the consequence). A disabled control has a tooltip saying why.
- Errors at the field (`FieldError`, input `status="error"`), with the fix. Required fields marked, optional ones say so.
- Every form field is `<FieldLabel required|optional hint="...">Label</FieldLabel>` then the input (UX21). `hint` is
  required: one short line under the label, above the input, so inputs in a row line up. In an antd `Form` use
  `label={<FieldLabel ...>}` with `requiredMark={false}`. Only errors and live feedback go under an input.
- Cards of one kind in a row are `EntityCard` (UX20): status in `extra`, the same fields on every card, every control
  in `footer` (pinned to the bottom, so the footers line up), a `note` where a neighbour has a control this card
  lacks. Crop instead of growing: `Kv clamp`, `ClampText lines={n}`, `ClampList max={3}`; cut text shows in full on
  hover, and only when it was cut.
- Lists: tabs (`Segmented`) left, one search field (with a `SearchOutlined` prefix, so "/" finds it) and one
  `FilterDrawer` right. Tables fit the card at 1440 px: every column has a width, secondary ones `responsive: ['xxl']`.
- Status counts are `StatusCount` in their own row; measures are `MetricCard` in another row. One primary button per
  area; row actions are default or link buttons.
- Plain ASCII hyphen only. Never the em dash or en dash characters, in code, comments or UI text.
- TypeScript strict, no `any`, no `@ts-ignore`, no unused imports.

## Phone (390 px)

- Tables: use `PhoneTable` from `components/common.tsx` with `keep={[...]}` (the 3 key column keys). On a phone it
  renders stacked rows: the first kept column is the row head, the others are labelled lines, rows stay tappable.
  `RmaTable` already does this for RMA lists.
- Header menus and panels: `ResponsiveMenu` / `ResponsivePopover` from `src/design/base/components` (a dropdown or
  popover on larger screens, a bottom sheet on a phone). No submenu that cascades out of a dropdown.
- The action bar of a work page: `<Flex className="action-bar" ...>`, buttons stack full width on a phone, primary last.
- Detail drawers: `size={phone ? '100%' : n}` (side drawers are full width on a phone anyway).
- Open every popup at 390 px before you finish: menus, popovers, drawers, dialogs, date pickers.

## Checking your work

`npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -E "<your files>"` must print nothing. Other people are writing
other files at the same time: ignore errors outside your files, and do not run `npm run build` or a dev server.
