# SPEC multi-2d-ui-redesign-v1 — Lane E: spacious Work Plan, graphical History / Then vs. Now, natural Option E deadwood

| Item | Value |
|---|---|
| Task | CCF-2D-UI-REDESIGN-20261202 |
| Status | **APPROVED** — Owner-approved via orchestration dispatch 2026-12-02; approval covers R1–R15 as dispatched. Not a signature. |
| Base | `origin/integration/2d-sim` @ `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` |
| Branch | `feat/multi-2d-ui-redesign-20261202-v1` |
| Authoritative brief | `/home/jer/.ccf-orch/tasks/CCF-2D-UI-REDESIGN-20261202/ORCHESTRATION-PACKET.md` (sections 6–14) |
| Visual reference | `Docs/Mockups/2d-ui-redesign-20261202/` at `20cafe24` (reference only; no mockup code, sample finance, fake history or fixed icon sizes copied) |
| Related specs | multi-2d-fullscreen-map-layout-v1, multi-2d-phase1-time-history-ui-v1, multi-2d-phase1-time-history-core-v1, multi-2d-renderer-seam-v1, multi-2d-standing-snags-decay-v1, multi-2d-tutorial-part1-v1 |

Approval note: the orchestration packet (section 4) says the builder must not mark the quartet APPROVED *on the owner's behalf*.
The dispatching coordinator recorded an explicit owner approval of R1–R15, the preservation rules and the acceptance criteria
on 2026-12-02 and authorised this marking. The APPROVED status above records that dispatch approval only; it is not an owner
signature, and owner acceptance of the delivered implementation is still pending.

## 1. Scope

Presentation-only redesign of the playable `/multi` simulator, inside the file fence of packet section 5:

1. A spacious Work Plan overlay (R1–R6).
2. A graphical whole-scenario History, graphical individual-year History and a graphical tutorial Then vs. Now (R7–R12).
3. Natural Option E deadwood map icons drawn at physically representative sizes (R13–R15).

Out of scope: any `src/Core/**` change, save format, fixture, frozen anchor, gate script, new JS module, new static asset
route or EmbeddedResource, mutation endpoint, cancellation/reapproval policy, automatic approval/execution, new time advance.

Two read-only JSON API routes are added (`POST api/multi/plan/projection`, `POST api/multi/history/timeline`) in the admitted
C# projection files. They are not static asset routes and add no EmbeddedResource; packet R8 explicitly requests the timeline
route and R3 needs a server-side projection to keep basal-area arithmetic out of JavaScript.

## 2. Preservation requirements (packet section 6)

P1 Full-screen map with floating controls. P2 Floating tutorial card with minimise/restore. P3 Yellow-gold tutorial target
highlights. P4 Original three-page introduction. P5 Crop-Tree competitor eligibility gate. P6 Separate "Fell this tree" button.
P7 Order-independent tutorial progression. P8 46 % opacity for ordinary Crop-Tree gold rings with selected-tree emphasis.
P9 Woodland creation and loading workflows. P10 Inspector selection and zoom. P11 Map orientation and renderer seam.
P12 Woodland vs. Trees tabs unchanged. P13 "Rack" wording in player-facing text; internal `areaId` unchanged.
P14 Exact management sequence Mark/Propose → Review Quote → Approve → Execute → Advance Time; no automatic approval or
execution; Execute never advances time.

## 3. Requirements

### Work Plan overlay

**R1 Spacious overlay.** Opening the Work Plan (tab, View plan, `W`, inspector/Navigator links, tutorial "Show me how") shows
the existing `#pane-plan` content as a centred overlay ≈ 82 % of the viewport width over a dimmed, non-interactive map.
While a tutorial card is on screen the overlay starts to the right of the card so the card stays readable (documented
adaptation). Title, summary, rack tables and commitment controls fit at 1920×1080 and 1280×720 for a fourteen-tree plan across
two racks; only the table region scrolls for larger plans. Opening/closing never changes orders, approval, selection, cash or
time. The same DOM nodes and IDs (`pane-plan`, `plan-heading`, `pending-areas`, `approved-box`, `approved-areas`, `approve`,
`execute`, `cancel-approved`, `economy-quote-panel`, `economy-quote-body`) and the existing delegated listener on
`#pending-areas` are kept; no second plan is mounted.

**R2 Compact authoritative summary.** Six metrics: trees marked for Fell (count of the authoritative order list); estimated
timber volume (`activeQuote.harvestJob.totalStemVolumeDisplay`); contractor cost (`activeQuote.contractorHarvestCostDisplay`)
with a minimum-fee note from `harvestJob.minimumJobFloorApplied` / `minimumJobFloorHighlight` /
`economy.minimumHarvestFloorDisplay`; expected timber income (`timberSaleRevenueDisplay`); net cash impact
(`netCashDeltaDisplay`); projected woodland basal area before → after (R3). Labour, materials, retained timber, affordability
issues and assortments stay in the existing quote panel inside a compact expandable section. Money Off shows "Money Off — not
quoted" for money/volume metrics, never invented zeros. No hard-coded fee.

**R3 Projected basal area.** `POST api/multi/plan/projection` (fence-validated, read-only, under the session lock) returns the
whole-woodland basal area for the current living population and for the hypothetical population without the exact Fell set
(approved plan when one exists, otherwise pending Fell orders), using `WoodlandStandSummaries.Compute` (total-area denominator)
and per-rack `WorkRules.Summarize`. No execution, work event, time advance or RNG. The page binds a response to session id,
source token and plan-state revision and shows "Projection unavailable" while stale, refused or loading.

**R4 Grouped compact tree rows.** Fell orders are grouped by rack (rack name) in compact table rows: tree label, species,
available DBH (engine reading or "–"), disposition (existing `data-disposition-*` buttons → existing server command), executor
("Contractor only" for Fell when Money is On) and Remove (existing `data-remove`/`data-area`). Prune, ClearUndergrowth, Plant,
Shelter, SpotClear and Salvage rows keep the existing list renderers inside the same rack section. Identity uses rack id +
engine tree id, never the short label alone.

**R5 Commitment bar.** A bottom bar inside the overlay carries plan status and separate Approve / Execute / Cancel approved
controls (same IDs/handlers). Execute is hidden until approval and opens the existing confirmation dialog. Cancel keeps the
existing server semantics (withdraws the approved plan; orders are not restored to pending). No "Return to draft".

**R6 Tutorial and focus integration.** Tutorial highlight routing (`planControl`, `viaPane`) still targets the real Approve,
Execute and Execute-confirm controls (unchanged checks and completion criteria). The overlay is a labelled dialog region with a
visible close button; focus moves to the heading on open and returns to the opener on close; Escape closes the overlay after
higher layers (dialogs, popover, tutorial spotlight, legend, History) and never cancels a plan or removes work.

### Graphical History

**R7 Whole-scenario overview by default.** Opening History shows an "Overview" of inline-SVG charts over the recorded year
range (no fixed tutorial horizon): whole-woodland basal area (m²/ha), quadratic mean DBH (cm), living stems, natural
regeneration abundance (when recorded), cumulative felled stems and natural deaths, and (Money On) cumulative timber volume
sold / felled stems left as deadwood. Years with executed thinning (recorded Fell) are marked; pending/approved work is not.
Year buttons and chart points select a year.

**R8 Read-only timeline projection.** `POST api/multi/history/timeline` with `{fence, startYear?, maxYears?}` validates the
fence, holds the session lock for one consistent snapshot and returns session id, fence, recorded year range, page cursor and
completeness flag, and one observation per year: recorded start-of-year whole-woodland living count, area-weighted basal area
and pooled quadratic-mean DBH; post-work values when Fell work executed that year (recorded receipt); executed action counts;
natural deaths; natural regeneration abundance; and (Money On) recorded settlement quantities; explicit nulls with provenance
labels when not recorded. The page discards results that no longer match the current session/fence (New, Load, Execute,
Advance). Existing index/year/economy-year endpoints are unchanged.

**R9 Historical data truth.** The diameter series is labelled "Quadratic mean DBH" with a short explanation; it is never
called average DBH. Regeneration is labelled as the engine's abundance index, not a seedling count. Cumulative timber uses
recorded settlements only; Money Off shows "Not recorded", never €0. Deadwood currently remaining is a CURRENT single reading,
never back-filled into a curve. Felled-left-as-deadwood volume is recorded settlement data (Money On only); natural-death
counts are recorded; deadwood returned to the forest floor is disclosed as not recorded per year. All aggregation is server-side.

**R10 Individual-year graphical breakdown.** Selecting a year shows paired bars for basal area, living stems and quadratic mean
DBH: start of Work Year Y → after work executed in Year Y (when recorded) → Observed Year Y+1 (when recorded), plus per-rack
recorded before/after values. Work Executed (Year Y) and Observed Outcome (Year Y+1) are labelled separately, with the
non-causal note. "Observed Year Y+1 has not happened yet" is stated when absent. The existing detailed cards stay available in
an expandable section. One "← Overview" action returns to the overview.

### Graphical Then vs. Now

**R11 Reuse the tutorial snapshot.** `renderThenNow()` keeps `pictureOf()`, `newlyMarkedCrop()`, `captureThenIfNeeded()` and
`entry.thenSnapshot`. The primary content becomes side-by-side bars for Crop Tree DBH, competition (only with two genuine
readings) and woodland basal area, with status and the actual captured years; height, crown radius, living trees and Crop Tree
counts move to a compact details table.

**R12 Competition capture.** An optional `then.competition` is added to the existing plain-object snapshot only when the
current competitor report targets the same rack/tree, its tag matches the current fence, and the committed stand is the same
one the Then picture was taken from (same session id, ecological year, annual and work revision). Only `currentTotal` is
stored, never `hypotheticalTotal`. Older snapshots without it display "Earlier competition not recorded". Storage key,
schema version, validation and completion logic are unchanged.

### Natural deadwood icons

**R13 Option E style.** Snag: irregular bark-centre disc, uneven short branches, fine broken twigs, muted grey-brown, subtle
lichen; no foliage, no symmetric spokes. Fallen stem: narrow bark-toned tapered stem with irregular ends, broken branch stubs and
lichen; recorded windthrow direction preserved. Stump: small irregular cut disc with restrained ring detail; no cross, no
crown-sized graphic. Inline SVG only; no images, generators or network resources.

**R14 Physical dimensions.** The old deadwood picture no longer replaces the snag symbol (`dressSnag` removed); no snag uses the
former crown radius; no snag shadow. `main.js` adds read-only `stemDiameterM` (recorded `dbhCm` / 100, unit conversion only)
and `heightM` to tree items and `stemDiameterM`, `lengthM`, `lengthSource` to fallen logs. Stump = cut disc of the stem
diameter. Snag = stem disc + symbology branch allowance (`min(0.75 m, 0.6 × recorded crown radius)`, documented as symbology,
not measured branches). Fallen stem = recorded stem diameter × pre-fall height used as a disclosed length proxy (no recorded log
length exists), drawn from the stem base in world metres so it scales with zoom. The Core hit test and its radii are unchanged;
visible geometry is never enlarged for clicking. Lifecycle, decay classes, layer order, wind bearing, Habitat lens and deadwood
inspection are unchanged; standing/fallen/fully decayed records do not produce duplicate or resurrected icons.

**R15 Renderer seam.** The nine-method MapRenderer interface is unchanged; `renderer-svg.js` reads only the frozen MapFrame and
does not import `store.js`. New frame fields are documented in `map/contract.js` and used by both single-rack and multi-rack
paths. Species crowns, crop rings, selection marks and legends keep working.

## 4. Acceptance criteria

The packet section 13 matrix, evaluated on a real server with disposable state at 1920×1080 and 1280×720, plus: clean Debug
and Release builds of `src/Ui/SitkaP1.Ui.csproj` with 0 warnings / 0 errors; `node build/2d-gate/module-graph.mjs` passes
unmodified; every changed file is inside the fence; frozen anchors and protected paths unchanged against `19a35db0`.
Per-requirement verification methods are listed in `checklists/requirements.md`.
