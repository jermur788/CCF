# Independent Review — CCF-2D-UI-REDESIGN-20261202 (Lane E)

| Field | Value |
|---|---|
| Task | `CCF-2D-UI-REDESIGN-20261202` — Lane E: spacious Work Plan overlay, graphical History / Then vs. Now, natural Option E deadwood |
| Reviewer identity | **Gemini 4 Neon** (Antigravity provider), fresh independent read-only review session — packet primary reviewer (routing note: both Codex GPT-6.2 Sol and GPT-6.1 Sol fallback tiers were unavailable due to provider 429 limits; Gemini 4 Neon serves as the packet's primary reviewer). I did **not** author any implementation, test, spec or builder handoff code for this task and did not rely on the builder's conclusions. |
| Independence & freshness | Fresh separate conversation session (`cff19243-38cd-478d-aaf9-1343bade778b`) started against the pushed candidate in a dedicated review worktree (`/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UIRedesign-Review-20261202`), with direct inspection of git diffs, source files, screenshots, build outputs, module graph and an independent live Playwright probe. |
| Reviewed commit (HEAD) | `00a34c33ffae9d4043007b347eb9bdd7cbe3db90` (implementation commit `ac028d76` + handoff commit `00a34c33`) |
| Pinned base | `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` (`origin/integration/2d-sim`) |
| Review branch | `docs/multi-2d-ui-redesign-review-20261202-v1` |
| Review date | `2026-12-02` |
| **Verdict** | **NEEDS CHANGES** |

**Source-immutability attestation:** I did not modify any implementation source, test file, specification file, builder handoff, protected path or read-only file. The sole file created by this review is this report (`Docs/Handoffs/MultiRack-Simulation-20261202/ui-redesign/INDEPENDENT-REVIEW.md`) on `docs/multi-2d-ui-redesign-review-20261202-v1`.

---

## 1. Verdict Rationale

The core architecture, file-fence discipline, zero-JS forestry/money calculation rule, read-only C# projection endpoints (`POST api/multi/plan/projection`, `POST api/multi/history/timeline`), commitment/cancellation semantics, historical QMD/provenance honesty, R12 tutorial persistence compatibility and physical-scale deadwood rendering are solid and build cleanly (0 warnings / 0 errors in clean Debug and Release builds; module graph PASS).

However, independent source inspection, visual inspection of the builder's 1280×720 screenshots and a live Playwright verification probe identified **two reproducible MAJOR UI/accessibility defects** against Packet R1, R6 and §13, plus **one MAJOR verification-harness defect** (and two MINOR findings) that must be fixed before approval:

1. **F-001 (MAJOR):** At 1280×720, both Work Plan rack tables horizontally overflow their `.plan-area` containers by 33 px (`scrollWidth: 517px` vs `clientWidth: 484px`), visually clipping the `REMOVE` column header to `REM` and pushing the `×` buttons 1 px past the rack card's right edge.
2. **F-002 (MAJOR):** The `#pane-plan` modal overlay (`role="dialog" aria-modal="true"`) lacks a Tab focus trap — pressing `Tab` escapes directly onto dimmed background controls including `#advance` (**Advance Year**), `#alert-badge` and `#legend-toggle`, violating R1 ("Dimmed map controls must not remain interactable through the overlay") and R6. Additionally, clicking the Work Plan tab (`[data-pane-button="plan"]`) does not move initial focus into `#pane-plan`, leaving focus on the dimmed tab button behind the backdrop.
3. **F-003 (MAJOR — test harness):** The builder's `R8-d` stale-response browser gate never generated a stale in-flight request (only 1 request fired because `state.historyTimelineKey` remained cached across close/reopen), so its PASS result did not prove stale-response discard. (My independent 2-request out-of-order HTTP 200 probe verified that the production guard in `time-history.js:232` *does* discard stale responses.) Also, `CONSOLE` silently filters 409 entries while printing `[]`.

---

## 2. Findings Table

| ID | Severity | Requirement | Location (`file:line`) | Observed behaviour | Why it matters |
|---|---|---|---|---|---|
| **F-001** | **MAJOR** | R1, §13 ("both viewports without clipping") | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css:1352,1354,1358,1385`<br>`Tools/MultiRackSitkaP1Lab/tests/ui-redesign/drive-ui-redesign.mjs:136-138` | At 1280×720 with 14 pending Fell orders across 2 racks (Money On), `.plan-racks` uses `repeat(auto-fit, minmax(30rem, 1fr))` (`480px`), placing both racks side by side in `484px` cells while each `.plan-table` requires `517px` (`white-space: nowrap`). Live measurement: `clientWidth: 484`, `scrollWidth: 517`, `overflowPx: 33` on both Rack 1 and Rack 2; `<th>Remove</th>` extends `+33px` past the container edge (visually truncated to `REM` in `1280x720-plan-overlay-14-pending.png`), and `button[data-remove]` extends `+1px` past the right edge. `R1-b` only hit-tested button centres and missed the horizontal overflow. (At 1920×1080: `overflowPx: 0`.) | Violates Packet §13's explicit 1280×720 "without clipping" acceptance criterion and impairs table legibility on the minimum supported desktop viewport. Minimal fix: tighten table/column widths at `<= 1599px` (e.g., compact header text/icon, tighter padding, and/or widening overlay from `82vw` to `84–85vw` within R1's 80–85% band) so `scrollWidth <= clientWidth` for both racks at 1280×720, and assert `scrollWidth <= clientWidth` in `R1-b`. |
| **F-002** | **MAJOR** | R1 ("Dimmed map controls must not remain interactable"), R6 (keyboard access & focus) | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:930`<br>`Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:1965-1968`<br>`Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js:957-977` | Live Playwright probe at 1280×720 confirmed two keyboard/focus failures on the `role="dialog" aria-modal="true"` Work Plan overlay: (1) clicking `[data-pane-button="plan"]` opens `#pane-plan` without moving focus inside (`activeElement` stays on `[data-pane-button="plan"]`, `insideOverlay: false`), contradicting `spec.md` R6 ("focus moves to the heading on open"); (2) pressing `Tab` inside the open overlay escapes onto background elements behind the dimmed backdrop (`#skip-trees`, `#alert-badge`, **`#advance` ("Advance Year")**, `#legend-toggle`). | Pointer input is blocked by `#plan-backdrop`, but keyboard users can Tab out of the modal Work Plan directly onto **Advance Year** (`#advance`) and other dimmed map controls, violating R1 and R6 and contradicting `aria-modal="true"`. Minimal fix: focus `#plan-heading` inside `showPane('plan')` when opening the overlay, and trap `Tab`/`Shift+Tab` within `#pane-plan` (or mark dimmed background regions `inert` while open, excluding `#tutorial-dock` when active). |
| **F-003** | **MAJOR** *(test/evidence)* | R8, §13 (`R8-d`, `CONSOLE`) | `Tools/MultiRackSitkaP1Lab/tests/ui-redesign/drive-ui-redesign.mjs:382-395,651-652` | (1) In `R8-d`, `#history-close` does not clear `state.historyTimelineKey`, so clicking `#history-open` hits the cache guard (`time-history.js:220`) and sends **0** requests for Year 16; the lone delayed request (`delayed requests 1`) is the post-Advance Year 17 request. The builder's gate therefore never exercised stale-response discard. (Production discard logic was verified separately by my live 2-request race probe.) (2) `CONSOLE` strips `/409 \(Conflict\)/` before asserting `=== 0` and prints `PASS ... []` while `summary-*.json` records two 409 console errors in `console[]`. | The builder's test suite overstates coverage of R8-d and presents a misleading empty-array `CONSOLE` detail. Fix `R8-d` to clear/reload before opening History and verify `delayed >= 2` with the stale Year-N response resolving *after* the newer Year-(N+1) response; report excluded synthetic 409 counts explicitly in `CONSOLE` detail (or issue negative-fence API probes outside the page context via Node `fetch`). |
| **F-004** | **MINOR** | R13 ("uneven short branches ... no symmetrical geometric spokes") | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:224-241` | While the snag's bark centre *is* drawn separately via `#ccf-snag-stem` (`multi.html:244-249`, `renderer-svg.js:383-389`), `#ccf-standing-dead` radiates 6 main branches of nearly uniform length (70–80 in `[-100,100]` viewBox units) and uniform `stroke-width="7"` from `(0,0)` at ~60° intervals (`-106°`, `-39°`, `+5°`, `+65°`, `+133°`, `-163°`; angular gaps `44°–68°`). At map zoom (`1920x1080-deadwood-map-zoomed.png`), where true-scale `stemR` is only ~3–5 px, the 6 radial arms dominate and visually read as a quasi-symmetrical 6-spoked asterisk rather than uneven natural broken limbs. | Falls short of R13's visual direction ("uneven short branches ... no symmetrical geometric spokes") relative to the approved Lane E mockup. Minimal fix: redraw `#ccf-standing-dead` with 3–5 genuinely asymmetric, uneven-length broken limbs (varied angles, lengths and taper) around the `#ccf-snag-stem` bark centre. |
| **F-005** | **MINOR** | R3, R8 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js:155-170`<br>`Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/time-history.js:219-247` | Both `refreshPlanProjection()` and `loadHistoryTimeline()` set `state.planProjectionKey = key` / `state.historyTimelineKey = key` *before* awaiting `readOnlyPost`, and do not clear the cached key when the request returns an error or refusal. Closing and reopening the Work Plan or History drawer while on the same `key` hits the early-return cache check and stays stuck on `"Projection unavailable"` / `"Charts unavailable"` until state mutates or Re-read is clicked. | Prevents simple close/reopen recovery from a transient read error. Minimal fix: clear the cached key (set to `null`) in the error/refusal branch before returning. |
| **F-006** | **NIT** | R13, R14 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js:244,451,1028-1030`<br>`Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:251-259` | `icons/deadwood.png` is still fetched asynchronously by `initArt()` even though `dressSnag()` was removed (disclosed by builder). Also, the `unavailable`-dimensions fallback in `buildDeadwoodNodes()` still uses the pre-redesign `#ccf-log` capsule (`0` occurrences in runs). | Non-blocking hygiene note only; neither affects normal rendering or causes errors. |

---

## 3. Explicit Adjudication of Contradictions and Disclosures (Items 1–8)

### Item 1 — `CONSOLE` gate `PASS` with `[]` vs two 409 entries in `summary-*.json`
- **Finding:** **MISLEADING GATE DETAIL (part of F-003); zero newly introduced console errors in normal UI operation IS met.**
- **Evidence:** In `drive-ui-redesign.mjs:35,651-652`, `page.on('console', ...)` captures every browser console error into `summary.console`, and line 651 filters out `/409 \(Conflict\)/` before evaluating `CONSOLE`. Both `summary-1920x1080.json` and `summary-1280x720.json` record exactly two `Failed to load resource: the server responded with a status of 409 (Conflict)` entries — caused by Chromium automatically logging failed `fetch()` HTTP 409 responses when the harness intentionally calls `api(page, ...)` inside `page.evaluate` for `R3-c` (stale `planStateRevision`) and `R8-b` (foreign `sessionId`).
- **Judgement:** Those two expected 409 refusals are synthetic negative-test probes, **not** newly introduced application errors. My independent live browser probe (which exercised Work Plan open/close/Tab, 1920×1080 + 1280×720, and a real History Advance race without synthetic 409 calls) recorded **`[]` (zero)** console or page errors. However, printing `PASS ... No console/page errors — []` when `summary.console` has length 2 is misleading reporting; the `CONSOLE` gate detail should disclose any excluded expected-409 count (or run negative-fence probes outside the browser page).

### Item 2 — `R8-d` stale-response check logged 1 delayed request instead of 2
- **Finding:** **BUILDER GATE DEFECTIVE (F-003); PRODUCTION DISCARD GUARD INDEPENDENTLY VERIFIED.**
- **Evidence:** Inspecting `drive-ui-redesign.mjs:382-395` against `time-history.js:218-248` reveals why only 1 delayed request occurred: History had already been opened at Year 16 earlier in `phaseHistory()`, populating `state.historyTimelineKey`. Clicking `#history-close` (`closeHistoryDrawer`) does not clear `historyTimelineKey`. Consequently, clicking `#history-open` at line 385 returned immediately at `time-history.js:220` (`state.historyTimelineKey === key`) with **zero** Year-16 timeline requests in flight. The single delayed request was the post-Advance Year-17 request triggered by `reread(false)`. Thus the builder's `R8-d` gate **did not demonstrate** stale-response discard at runtime.
- **Independent live verification:** My independent Playwright probe reloaded a clean page at Year 2, held the first `POST api/multi/history/timeline` (HTTP 200, 4861 B, Year 2) in flight while advancing to Year 3 and calling `reread(false)` (firing request #2: HTTP 200, 5958 B, Year 3), waited for Year 3 to render, and *then* released the stale Year-2 HTTP 200 response. Result: `reqCount: 2`, both HTTP 200, and the drawer remained on `"Whole woodland · Year 0 to Year 3"` (`endYear: 3`, `currentYear: 3`). Read-only revision consistency **works in production code** (`time-history.js:232`), but `drive-ui-redesign.mjs` must be repaired so the suite actually tests it.

### Item 3 — R6: No Tab focus trap (and missing initial focus on tab click)
- **Finding:** **CONFIRMED MAJOR DEFECT (F-002).**
- **Evidence:** Packet R1 explicitly requires *"Dimmed map controls must not remain interactable through the overlay"* and Packet R6 requires *"Support keyboard access, visible focus, Escape precedence, close-button behaviour and focus restoration"*; `spec.md` R6 adds *"focus moves to the heading on open"*. My live probe confirmed both that: (a) clicking `[data-pane-button="plan"]` (`main.js:1965-1968`) leaves focus outside `#pane-plan` on the dimmed tab button; and (b) pressing `Tab` inside the open `role="dialog" aria-modal="true"` overlay escapes directly to `#skip-trees`, `#alert-badge`, **`#advance` ("Advance Year")**, and `#legend-toggle` behind `#plan-backdrop`. Because keyboard users can reach and trigger **Advance Year** through the dimmed backdrop, this is a **MAJOR** defect (not a minor follow-up).

### Item 4 — R12-c `hypotheticalTotal` equals `engineNow` (`4.5856004`)
- **Finding:** **VERIFIED BENIGN (NON-FINDING).**
- **Evidence:** Inspected `src/Ui/multi/tutorial/runner.js:271-288,342-351` and grepped the entire `src/` tree for `hypotheticalTotal`. `runner.js` **never** reads `report.hypotheticalTotal` — `genuineCompetition()` strictly reads `report.currentTotal` after verifying `comp.areaId === areaId`, `report.targetTreeId === treeId`, and `st.competitionTag === JSON.stringify([currentFence(), st.competitionTarget])`. The only UI references to `hypotheticalTotal` remain in untouched read-only `panels/fell-draft.js:118` and protected `wwwroot/app.js:1201`.
- **Why they are equal in R12-c:** In `src/Core/PlayerCompetitionDiagnostics.cs:34-52`, `after` (`HypotheticalTotal`) sums the exact same neighbour contributions as `current` (`CurrentTotal`) excluding only neighbours with `Pending` or `Approved` Fell orders. In `drive-ui-redesign.mjs:484-521`, R12-c runs at Year 3 *after* the Year-0 plan was executed and 3 years elapsed, so **no pending or approved Fell orders exist** (`removal == "None"` for every neighbour). Therefore `HypotheticalTotal === CurrentTotal === 4.5856004` is an exact mathematical identity of the empty-plan state, not misuse of `hypotheticalTotal`.

### Item 5 — Two new POST routes (`api/multi/plan/projection`, `api/multi/history/timeline`)
- **Finding:** **ACCEPTABLE / COMPLIANT (NON-FINDING).**
- **Evidence:** Inspected `src/Ui/MultiRoutes.cs:201-203` and `src/Ui/MultiApi.History.cs:314-537`.
  - Both routes are strictly **read-only JSON queries** using `POST` solely to carry the `MultiAreaFence` JSON body (matching existing read-only fenced queries `api/multi/history/year`, `api/multi/competition`, `api/multi/scots-pine/tree`, `api/multi/birch-alder/tree`, `api/multi/economy/history/year`).
  - Both validate `MultiFenceMembers` via `ReadMultiRequestAsync`, acquire `multiHost.SyncLock`, validate the fence via `ValidateFenceNotice` (returning HTTP 409 on mismatch), call only pure read-only Core helpers (`WorkRules.Summarize`, `WoodlandStandSummaries.Compute`, `ReadHistoryIndex`, `ReadHistoryYear`, `ReadEconomyHistoryYear`), and perform zero state mutation, zero RNG consumption and zero save writes.
  - Neither adds a JS module, static asset route or `EmbeddedResource` (`SitkaP1.Ui.csproj` unchanged; module count stays at 26). Packet R8 explicitly requests `POST api/multi/history/timeline` ("read-only query with a body, not a mutation") and Packet §5 explicitly permits read-only presentation projection endpoints in `MultiApi.History.cs` and `MultiRoutes.cs` to satisfy R3 without JS forestry math.

### Item 6 — R14 disclosures (height proxy, snag branch symbology, fully-decayed code-only check, Core click targets)
- **Finding:** **HONESTLY DISCLOSED AND ACCEPTABLE UNDER R14 (NON-FINDING).**
  1. *Fallen length uses pre-fall height as a proxy:* Explicitly permitted by Packet R14 (*"if only pre-fall height is available, treat it as a clearly acknowledged length proxy, not measured log length"*). Verified in `main.js:284-285` (`lengthSource: 'height-proxy'`), `map/contract.js:39,46-47`, `renderer-svg.js:1024` (`data-length-source="height-proxy"`), legend copy (`renderer-svg.js:1834`), and `IMPLEMENTATION-HANDOFF.md:125`.
  2. *Snag branch spread is symbolic (`min(0.75 m, 0.6 × crownRadiusM)`):* Explicitly permitted by Packet R14 (*"otherwise a restrained visual allowance around the stem explicitly classified as symbology"*). Verified not to be a fixed universal snag-to-crown ratio (it caps at a fixed `0.75 m` for larger trees so reach/crown shrinks with crown size, while keeping smaller trees' snags strictly inside the former crown radius). Documented as symbology in `contract.js:31`, `renderer-svg.js:331-333` and handoff.
  3. *Fully-decayed (`CompleteBreakdown`) no-icon path verified by code inspection only:* Honestly disclosed in `IMPLEMENTATION-HANDOFF.md:140-141` (`broken: 0` at Year 20 in the scenario). Verified by inspection of `main.js:126-140,247-270` (`deadwoodIsActive` / `stage !== 'CompleteBreakdown'` filters untouched) and `renderer-svg.js:483` (`if (dead && !item.standsAsSnag) return [];`). Acceptable disclosure; runtime confirmation of `CompleteBreakdown` remains NOT TESTED.
  4. *Click targets remain unchanged Core radii:* Explicitly required by Packet R14 (*"Do not change the Core map scene contract or its selection algorithm ... Keep visual geometry separate from any minimum pointer hit target; do not enlarge the visible object for a larger click target"*). Verified in `renderer-svg.js:564,730` (transparent `circle.crown` hit disc remains `r = item.radiusM`, while visible `stumpNodes()` / `snagNodes()` use `stemDiameterM`).

### Item 7 — Spec quartet `APPROVED` status citing owner's dispatch approval
- **Finding:** **ACCEPTABLE / NO FABRICATED SIGNATURE (NON-FINDING).**
- **Evidence:** Inspected `specs/multi-2d-ui-redesign-v1/{spec.md,plan.md,tasks.md,checklists/requirements.md}`. All four files state verbatim: `"Owner-approved via orchestration dispatch 2026-12-02; approval covers R1–R15 as dispatched. Not a signature."` `spec.md:13-16` explicitly cites Packet §4's prohibition against marking APPROVED on the owner's behalf, explains that the dispatching coordinator recorded explicit owner approval of R1–R15 on 2026-12-02, clarifies that the status records that dispatch approval only (not a signature), and states that owner acceptance of the delivered implementation remains pending. This is transparent, does not fabricate an owner signature, and satisfies Packet §4 as far as is possible under the dispatch record.

### Item 8 — Coordinator visual and source observations (i), (ii), (iii)
- **(i) 1280×720 Work Plan rack tables clip `REMOVE` header and push remove buttons to/over card edge:** **CONFIRMED FINDING — MAJOR (F-001).** Confirmed both visually in `1280x720-plan-overlay-14-pending.png` (header visually truncated to `REM` on both Rack 1 and Rack 2) and via live DOM measurements (`clientWidth: 484px`, `scrollWidth: 517px`, `+33px` horizontal overflow, `thRightMinusSecRight: +33px`, `rmRightMinusSecRight: +1px`).
- **(ii) `#ccf-standing-dead` has 8 radiating branches with no drawn trunk vs R13/R14:** **PARTIALLY CONFIRMED FINDING — MINOR (F-004).**
  - *Not substantiated ("no drawn trunk"):* The snag **does** have an irregular bark-centre stem — the builder intentionally placed it in a separate symbol `#ccf-snag-stem` (`multi.html:244-249`) drawn on top of `#ccf-standing-dead` in `snagNodes()` (`renderer-svg.js:383-389`) so the bark centre scales to exact physical `dbhCm / 100` independently of branch symbology reach.
  - *Substantiated ("roughly even angular spacing / symmetrical geometric spokes"):* `#ccf-standing-dead` (`multi.html:224-241`) draws 6 long main branches of nearly uniform length (70–80 units) at ~60° intervals (`44°–68°` gaps) plus 2 short stubs. At map zoom (`1920x1080-deadwood-map-zoomed.png`), the small true-scale stem disc is dwarfed by those 6 evenly spaced arms, reading visually like a 6-spoked asterisk. Logged as **F-004 (MINOR)**.
- **(iii) `#ccf-log` fixed 32×12 capsule stretched non-uniformly to 15–29 m:** **NON-FINDING (premised on misreading).**
  - In `renderer-svg.js:1020-1031`, production fallen stems with available stem dimensions (all 114 logs in the runs; 0 unavailable) **do not use `#ccf-log` at all**. They are drawn procedurally in world metres by `fallenStemNodes()` (`renderer-svg.js:395-433`) as a tapered bark polygon (`dw-log-stem`) with broken stubs, grain line and lichen dots — zero non-uniform stretching of `#ccf-log` occurs, as confirmed in `1920x1080-deadwood-map-zoomed.png`. `#ccf-log` is only rendered in the `else` fallback branch (`renderer-svg.js:1028-1030`) at its original screen-space aspect ratio `26*mpp × 10*mpp` (2.6:1, matching 32×12) when stem readings are unavailable. (Separately, the builder accurately disclosed that 15–29 m true-scale windthrown stems are visually prominent across racks — a direct consequence of the R14 height-proxy rule rather than SVG distortion.)

### Tutorial persistence & save compatibility judgement (R12)
- **Verdict:** **PASS / SAFE.**
- **Evidence:** `src/Ui/multi/tutorial/persistence.js` is read-only and untouched (`STORAGE_KEY = 'ccf.multi.tutorial.v1'`, `schemaVersion: 1`, browser `localStorage` only — never touches saved woodland game files or `src/Core/**`). `validLesson()` (`persistence.js:27-34`) validates `isPlainObject(entry.thenSnapshot)` without rejecting optional nested keys. `runner.js:243-245,280-288` adds optional `then.stand` and `then.competition` (`currentTotal` only). Existing snapshots without `then.stand` are left untouched by `fillThenCompetition()` (preventing false retroactive baseline capture) and display `"Earlier competition not recorded."` in `renderThenNow()` (`runner.js:351`). Step completion checks (`checks.js`, `tutorialAfterRender` evaluation) are unchanged.

---

## 4. Independent Verification of Packet Section 15 Items (a–j)

- **(a) File fence & protected paths:** **PASS.** Exact 20 changed files (`19a35db0..00a34c33`), all within Packet §5's admitted presentation, conditional C# projection, spec, handoff and `tests/ui-redesign/**` fences. Zero edits to `src/Core/**`, `src/Ui/wwwroot/**` (git tree ID `dabdbd7fa07cd01148af14464c45ceea02548378` matches pinned `frozen-anchors.json`), `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `fixtures/**`, `build/**`, save formats, or any of the 7 read-only JS files (`commands.js`, `inspector.js`, `fell-draft.js`, `checks.js`, `curriculum.js`, `lessons/**`, `persistence.js`). Frozen anchors 1–6 and 8 source pins + `.p0ref/SitkaLab.Core.dll` SHA-256 (`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`) verified unchanged; runtime anchors 7 and 9 not re-run (no Core changes; not claimed requalified).
- **(b) Zero JS forestry / volume / basal-area / money calculations:** **PASS.** Audited `work-plan.js`, `time-history.js`, `runner.js`, `main.js`, `renderer-svg.js`, `store.js`, `api.js`. Every displayed forestry, volume, basal-area, QMD, competition and money value comes directly from server endpoints (`activeQuote`, `api/multi/plan/projection`, `api/multi/history/timeline`, `api/multi/history/year`, `api/multi/economy/history/year`, `api/multi/competition`). The only client math is permitted cm→m unit conversion (`dbhCm / 100` in `main.js:126`), diameter→radius (`stemDiameterM / 2`), chart/bar pixel scaling, and visual symbology geometry.
- **(c) Work Plan commitment & cancellation semantics:** **PASS.** Separate `#approve` and `#execute`; `#execute` hidden until `view.approved !== null` (`work-plan.js:470`); `#execute` opens existing `#execute-dialog` confirmation (`main.js:1951`); `#cancel-approved` invokes existing `onCancelApproved` → `api/multi/plan/cancel` → `Adapter.CancelApproved` with no automatic return-to-pending (`R5-d`: `pending after cancel 0`); no time advance on Execute (`R5-c`: `year 0 → 0`); no automatic approval or execution.
- **(d) Read-only History projection:** **PASS (production) / F-003 (test harness) / F-005 (minor retry edge case).** `POST api/multi/history/timeline` is strictly read-only under `multiHost.SyncLock`, validates fence (409 on stale/foreign), bounds pagination (`DefaultTimelineMaxYears = 120`, `MaxTimelineMaxYears = 200`, `startYear >= 0`, `maxYears >= 1`), returns explicit nulls and provenance (`RECORDED`, `CURRENT`, `NOT RECORDED`), computes exact area-weighted basal area and stem-weighted pooled QMD (`MultiApi.History.cs:539-556`), and avoids per-year HTTP fetches from the browser (server reads in-memory annual outcomes inside one locked snapshot). Stale async response discard verified live by reviewer probe.
- **(e) Historical DBH metric labelling:** **PASS.** `MultiApi.History.cs:528-531` and `time-history.js:357-358,434` label the recorded diameter series `"Quadratic mean DBH"` with explanation; diff grep confirms `"average DBH"` appears only in the disclaimer `"arithmetic average DBH is not recorded by year"`.
- **(f) Competition baseline honesty:** **PASS.** `runner.js:271-288` captures only `report.currentTotal` for exact matching rack/tree/fence/committed stand; never uses `hypotheticalTotal`; renders `"Earlier competition not recorded."` when absent (`runner.js:351`).
- **(g) Map dimensions & scaling:** **PASS with F-004 (MINOR).** `main.js:126,156-157,283-285` passes read-only `stemDiameterM` (`dbhCm / 100`), `heightM`, `lengthM` and `lengthSource: 'height-proxy'`. `renderer-svg.js` draws compact stumps at exact stem diameter (no cross), snags with stem disc + restrained symbolic branch reach (`<` former crown radius, no fixed universal crown ratio, no snag shadow), and world-metre tapered fallen stems that scale with zoom and preserve wind bearing, decay stages, Habitat lens, click targets and layer order. Duplicate/ghost checks pass for active Standing/Fallen records; `CompleteBreakdown` exclusion verified by code inspection only.
- **(h) Removal of old snag art substitution:** **PASS.** `dressSnag()` removed from `renderer-svg.js:306`; `#ccf-standing-dead` remains pure inline vector after async art load.
- **(i) Preservation (P1–P14):** **PARTIAL — P1/P14 intact in core flows, but F-002 exposes `#advance` to keyboard Tab while Work Plan overlay is open** (detailed table below).
- **(j) Module graph & builds:** **PASS.** Independently re-run on candidate `00a34c33` — 26 modules, acyclic, `renderer-svg.js` imports only `dom.js` and `map/contract.js` (no `store.js`), clean Debug build 0W/0E, clean Release build 0W/0E.

---

## 5. Preservation Checklist (P1–P14)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| **P1** | Full-screen map with floating controls | **PASS (caveat: F-002)** | `multi.html:88-96,545-645`; map-first layout preserved; dimmed map controls blocked for pointer input during Work Plan overlay, though keyboard Tab escapes to floating controls (**F-002**). |
| **P2** | Floating tutorial card with minimise/restore | **PASS** | `multi.html`, `main.js:1690`, `multi.css:1328-1330` (card stays raised beside overlay); visually verified in `1280x720-tutorial-plan-overlay.png`, `1920x1080-tutorial-then-now.png`, builder gate `P2`. |
| **P3** | Yellow-gold tutorial target highlights | **PASS** | `main.js:648-735`; visually verified gold highlight + `NEXT` badge on `#approve` in `1280x720-tutorial-plan-overlay.png` and builder gates `P3`, `R6-c`. |
| **P4** | Original three-page introduction | **PASS** | `tutorial/curriculum.js` untouched (read-only); builder gate `P4` (`Page 1 of 3|Page 2 of 3|Page 3 of 3`). |
| **P5** | Crop-Tree competitor eligibility gate | **PASS** | `panels/fell-draft.js` untouched (read-only); builder gate `P5/P6`. |
| **P6** | Separate "Fell this tree" button | **PASS** | `panels/inspector.js` untouched (read-only); `#add-reference` intact; builder gate `P5/P6`. |
| **P7** | Order-independent tutorial progression | **PASS** | `tutorial/checks.js` and `tutorial/lessons/**` untouched (read-only); `tutorialAfterRender` check evaluation unchanged. |
| **P8** | 46% opacity for ordinary Crop-Tree gold rings, selected emphasis | **PASS** | `renderer-svg.js:1572-1577`; builder gate `P8` (`selected 1, ordinary 0.46`). |
| **P9** | Woodland creation and loading workflows | **PASS** *(inspection + harness usage)* | `dialogs/woodland.js` and `dialogs/saves.js` untouched; `woodland/new` exercised in browser runs; interactive Saves dialog UI not re-tested. |
| **P10** | Inspector selection and zoom behaviour | **PASS** | `panels/inspector.js` untouched; zoom controls verified in builder gate `R14-e` and `1920x1080-deadwood-map-zoomed.png`. |
| **P11** | Map orientation and renderer seam | **PASS** | `multi.html:510` (`rotate(90)`); `renderer-svg.js:2256-2268` keeps all 9 `MapRenderer` methods; module graph confirms no `store.js` import in `renderer-svg.js`. |
| **P12** | Woodland vs. Trees tabs unchanged | **PASS** | `multi.html:554-555` (`Woodland`, `Trees` lenses) and `multi.html:661-664` (`Tree`, `Trees` tabs) untouched. |
| **P13** | "Rack" wording in player-facing text; internal `areaId` unchanged | **PASS** | Inspected all diffs; zero player-facing `"Lane"` introduced; internal `areaId` preserved throughout. |
| **P14** | Exact sequence Mark/Propose → Review Quote → Approve → Execute → Advance Time; no auto-approve/execute; no time advance on Execute | **PASS** | Inspected `work-plan.js`, `main.js`, `MultiApi.History.cs`; builder gates `R5-a..d`. |

---

## 6. File-Fence Verification

Exact changed files (`git diff --name-status 19a35db0d4acf830c0ec58fff3fb0bd59aa8a901..00a34c33ffae9d4043007b347eb9bdd7cbe3db90`): **20 files**, all admitted by Packet §5.

| Status | File | Fence Category |
|---|---|---|
| `A` | `Docs/Handoffs/MultiRack-Simulation-20261202/ui-redesign/IMPLEMENTATION-HANDOFF.md` | Admitted docs |
| `A` | `Docs/Handoffs/MultiRack-Simulation-20261202/ui-redesign/LANE-ADMISSION.md` | Admitted docs |
| `M` | `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.History.cs` | Conditional read-only C# projection |
| `M` | `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs` | Conditional read-only C# projection |
| `M` | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js` | Primary presentation |
| `M` | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` | Primary presentation |
| `M` | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/contract.js` | Primary presentation |
| `M` | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js` | Primary presentation |
| `M` | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` | Primary presentation (no trailing LF preserved) |
| `M` | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` | Primary presentation |
| `M` | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/time-history.js` | Primary presentation |
| `M` | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js` | Primary presentation |
| `M` | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js` | Primary presentation |
| `M` | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js` | Primary presentation |
| `A` | `Tools/MultiRackSitkaP1Lab/tests/ui-redesign/drive-ui-redesign.mjs` | Admitted targeted tests |
| `A` | `Tools/MultiRackSitkaP1Lab/tests/ui-redesign/run-ui-redesign.sh` | Admitted targeted tests |
| `A` | `specs/multi-2d-ui-redesign-v1/checklists/requirements.md` | Admitted spec quartet |
| `A` | `specs/multi-2d-ui-redesign-v1/plan.md` | Admitted spec quartet |
| `A` | `specs/multi-2d-ui-redesign-v1/spec.md` | Admitted spec quartet |
| `A` | `specs/multi-2d-ui-redesign-v1/tasks.md` | Admitted spec quartet |

Protected paths (`src/Core/**`, `src/Ui/wwwroot/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `fixtures/**`, `build/**`) and all 7 read-only JS files: **0 changes**.

---

## 7. Evaluation of Builder's "108 PASS / 0 FAIL" Claim

**Not fully supported as stated.** While the builder's script genuinely emitted 108 `PASS` lines and 0 `FAIL` lines across both viewports, independent inspection and live probing require downgrading the following gates:

| Builder Gate | Builder Claim | Independent Adjudication | Reason |
|---|---|---|---|
| `1280x720 R1-b` | PASS | **DOWNGRADE → FAIL** | Rack 1 and Rack 2 tables overflow horizontally by 33 px (`517px` vs `484px`), visibly clipping `REMOVE` to `REM` (**F-001**). The gate only hit-tested remove-button centres and ignored `scrollWidth > clientWidth`. |
| `1920x1080 R8-d` & `1280x720 R8-d` | PASS | **DOWNGRADE → NOT VERIFIED (by builder harness)** | Cached `historyTimelineKey` caused 0 Year-16 requests on reopen; `delayed requests 1` was only the post-Advance Year-17 request (**F-003**). *Subsequently verified PASS by independent reviewer's 2-request out-of-order HTTP 200 probe.* |
| `1920x1080 CONSOLE` & `1280x720 CONSOLE` | PASS (`[]`) | **DOWNGRADE → PASS WITH CAVEAT (misleading detail)** | `summary-*.json` records two `409 (Conflict)` console errors from synthetic negative tests (`R3-c`, `R8-b`) that line 651 silently filtered before printing `[]` (**F-003**). Normal UI operation produced 0 console errors in reviewer probe. |
| `1920x1080 R6-a/b` & `1280x720 R6-a/b` | PASS | **INCOMPLETE COVERAGE** | Did not test initial focus on `[data-pane-button="plan"]` click (fails: stays outside overlay) or Tab containment inside `#pane-plan` (fails: Tab escapes to `#advance` behind backdrop, **F-002**). |

---

## 8. Verification Scope: Run vs. Inspected vs. Not Verified

### Actually run by this independent reviewer (on `00a34c33`, `TMPDIR=/tmp/ccf-review-tmp` outside repo)
- **Toolchain observed:** `.NET SDK 8.0.134` (`/home/jer/.dotnet/dotnet`), `Node v26.14.0` (`/home/jer/.local/share/vite-plus/bin/node`), `Google Chrome for Testing 159.0.8154.6` (`~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`), Playwright (`/home/jer/.npm/_npx/705bc6b22212b352/node_modules/playwright`).
- **Module graph:** `node build/2d-gate/module-graph.mjs /tmp/ccf-review-tmp/module-graph.json` from lab root → **PASS** (`26 modules, acyclic, all reachable from main.js, 1 module script tag`; `renderer-svg.js` edges: `["dom.js", "map/contract.js"]`).
- **Clean Debug build:** `rm -rf src/Ui/bin src/Ui/obj src/Core/bin src/Core/obj && ~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug -p:P0CorePath=<integration .p0ref/SitkaLab.Core.dll> --nologo --disable-build-servers --no-incremental` → **PASS, 0 Warning(s), 0 Error(s)**.
- **Clean Release build:** same with `-c Release` after cleaning Release `bin/obj` → **PASS, 0 Warning(s), 0 Error(s)**.
- **File fence, `wwwroot` tree ID, `.p0ref` SHA-256 and frozen-anchor source checks (anchors 1–6, 8):** all verified via git/node/sha256sum → **PASS**.
- **Independent Playwright live probe** against freshly built Debug `sitkap1-ui.dll` on scratch fixture + scratch `XDG_DATA_HOME`:
  - `PROBE_FOCUS_TAB_CLICK`: `{"tag":"BUTTON","id":null,"paneButton":"plan","insideOverlay":false}` (**FAIL — F-002**).
  - `PROBE_CLIP_1280`: both racks `clientWidth: 484, scrollWidth: 517, overflowPx: 33, thRightMinusSecRight: 33, rmRightMinusSecRight: 1` (**FAIL — F-001**).
  - `PROBE_CLIP_1920`: both racks `clientWidth: 746, scrollWidth: 746, overflowPx: 0` (**PASS**).
  - `PROBE_TAB_ESCAPE`: `W` focused `#plan-heading`, then `Tab` escaped `#pane-plan` to `BODY`, `#skip-trees`, `#alert-badge`, **`#advance`**, `#legend-toggle` (**FAIL — F-002**).
  - `PROBE_TRUE_STALE_R8D`: 2 real HTTP 200 timeline requests (`4861 B` Year 2 held and delivered *after* `5958 B` Year 3); drawer stayed `"Whole woodland · Year 0 to Year 3"`, `endYear: 3` (**PASS** for production code).
  - `PROBE_CONSOLE_ERRORS_NORMAL`: `[]` (**PASS**).

### Inspected only (not re-executed end-to-end by reviewer)
- Full source diffs of all 20 changed files, plus read-only inspection of `persistence.js`, `fell-draft.js`, `MultiAreaHistoryQuery.cs`, `WoodlandStandSummary.cs`, `PlayerCompetitionDiagnostics.cs`, `MultiAreaContinuation.Commands.Economy.cs`, `SitkaP1.Ui.csproj`, `SitkaP1.Core.csproj`, and mockup reference commit `20cafe24`.
- Builder `run.log`, `summary-1920x1080.json`, `summary-1280x720.json`, and 12 of the 28 PNG screenshots visually inspected (`1280x720-plan-overlay-14-pending.png`, `1920x1080-plan-overlay-14-pending.png`, `1280x720-plan-overlay-approved.png`, `1280x720-plan-overlay-money-off.png`, `1280x720-tutorial-plan-overlay.png`, `1920x1080-tutorial-then-now.png`, `1920x1080-history-overview.png`, `1280x720-history-overview.png`, `1920x1080-history-year-thinning.png`, `1920x1080-deadwood-map-zoomed.png`, `1920x1080-deadwood-legend.png`, `1920x1080-deadwood-habitat-lens.png`).
- Full 4-phase `run-ui-redesign.sh` matrix was not re-run in full because targeted live probing already reproduced F-001/F-002 and verified R8-d.

### Could not verify / NOT TESTED
- Runtime stdout frozen anchors 7 and 9, `Core.Tests`, `Phase1.Save.Tests`, `selftest.sh`, Unity, Windows/Edge, screen readers (explicitly out of scope / not run per Packet §12).
- `CompleteBreakdown` fully-decayed deadwood suppression at runtime (`broken: 0` at Year 20; verified by code inspection only).
- Existing legacy browser test suites (`tests/fullscreen-layout-ui`, `phase1-time-history-ui`, etc.), which the builder disclosed were not run and may require selector updates for intentional DOM changes.
- Owner subjective aesthetic acceptance of Option E deadwood icons and 15–29 m fallen stem prominence.

---

Reviewed commit 00a34c33ffae9d4043007b347eb9bdd7cbe3db90. Verdict: NEEDS CHANGES.
