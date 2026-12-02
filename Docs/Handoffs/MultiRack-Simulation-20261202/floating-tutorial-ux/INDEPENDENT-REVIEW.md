# INDEPENDENT REVIEW — MULTI-2D Floating Tutorial UX (Lane B)

**Reviewer role:** Independent non-author audit and binding integration decision (no implementation changes made; no merge performed).  
**Review date (UTC):** 2026-12-02  
**Authoritative task packet:** `/home/jer/Development/CCF-Multi-2D-FloatingTutorial-Evidence-20261202/TASK-PACKET.md`  
**Implementer handoff reviewed:** `IMPLEMENTER-RESULT.md`, `HIGHLIGHT-MAPPING.md`

---

## 1. Provenance & Git / File-Fence Audit

| Item | Verified Value |
|---|---|
| Feature branch | `feat/multi-2d-floating-tutorial-ux-20261202-v1` |
| Feature HEAD reviewed | `ae6328b24adaf8d32c54f68c1fa7b1396947349d` |
| Implementation commit | `2b2f9b67e598ec366e4d42b1a6f9c7315e950db3` |
| Handoff-docs commit | `ae6328b24adaf8d32c54f68c1fa7b1396947349d` |
| Base ref (`origin/integration/2d-sim`) | `e2fcc76812f2f82737c10a3c2844a719eaa9ec64` (unchanged; verified merge-base) |
| `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` (unchanged) |
| Review checkout | `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-FloatingTutorial-Review-20261202` |
| Review branch | `review/multi-2d-floating-tutorial-ux-20261202-v1` |
| Tooling used by reviewer | .NET SDK 8.0.133 (`global.json`), Node `v26.14.0`, headless Chromium `156.0.8078.79 for Linux Mint` (`/usr/bin/chromium`) |

### File-fence verification (`git diff --stat` and `--name-only e2fcc76812f2f82737c10a3c2844a719eaa9ec64..HEAD`)

9 files changed (`911 insertions(+), 31 deletions(-)`), **all** strictly within Section 2 writable paths:

- `Docs/Handoffs/MultiRack-Simulation-20261202/floating-tutorial-ux/HIGHLIGHT-MAPPING.md`
- `Docs/Handoffs/MultiRack-Simulation-20261202/floating-tutorial-ux/IMPLEMENTER-RESULT.md`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/inspector.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js`
- `Tools/MultiRackSitkaP1Lab/tests/floating-tutorial-ux/drive-floating-tutorial.mjs`

**Fenced paths touched:** NONE. Verified zero diffs under `src/Ui/multi/tutorial/**`, `src/Ui/multi/map/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Core/**`, `src/Ui/wwwroot/**`, `build/2d-gate/**`, `tests/fullscreen-layout-ui/**`, `tests/tutorial-flow-fix/**`, `tests/screen-polish-ui/**`, and `tests/shared/**`.

---

## 2. Independently Reproduced Gates

All commands were executed by the reviewer from `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-FloatingTutorial-Review-20261202/Tools/MultiRackSitkaP1Lab` (external scratch/output under `/tmp/ccf-lane-b-review-20261202/`, leaving the implementer's evidence directory untouched).

| Gate | Command | Reproduced Result |
|---|---|---|
| P0 reference | `bash build/build-p0-core-ref.sh` | **PASS** — `SitkaLab.Core.dll` `sha256=9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` | **PASS — 0 Warning(s), 0 Error(s)** |
| Debug build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental` | **PASS — 0 Warning(s), 0 Error(s)** |
| Module graph | `node build/2d-gate/module-graph.mjs` | **PASS** — 26 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| File fence & refs | `git rev-parse`, `git merge-base`, `git diff --stat --name-only e2fcc768..HEAD` | **PASS** — 9 files all in writable list; `origin/main` and `origin/integration/2d-sim` pinned and unchanged |
| New targeted suite | `node tests/floating-tutorial-ux/drive-floating-tutorial.mjs /tmp/ccf-lane-b-review-20261202/floating-tutorial` | **PASS — 82 pass / 0 fail**. 1920×1080: G1 9/0, G2 17/0, G3 13/0, G4 2/0 (41/0). 1280×720: G1 9/0, G2 17/0, G3 13/0, G4 2/0 (41/0). |
| Fullscreen layout (3 runs) | `EDGE=/usr/bin/chromium bash tests/screen-polish-ui/run-fullscreen-regression-linux.sh <dir>` (starts fresh `sitkap1-ui`, seeds `woodland/new`, runs unchanged `node tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs --url <capability>/multi --out <dir>`) | **PASS 3 / 3 runs** (exit 0 on Runs 1, 2, 3). Every run passed G1–G8 at 1920×1080, G1–G8 at 1280×720, and M1 Money On (0 failed). |
| Tutorial flow fix (HEAD) | `UI_DLL=$PWD/src/Ui/bin/Debug/net8.0/sitkap1-ui.dll node tests/tutorial-flow-fix/drive-tutorial-flow.mjs <dir>` | **FAIL — 79 pass / 4 fail** (exit 1). `single`: PASS both viewports. `intro`: FATAL both viewports (identical to base). `multi`: FATAL both viewports (`Timeout waiting for competitor ranks`, by design under R3). |
| Screen polish (HEAD) | `EDGE=/usr/bin/chromium bash tests/screen-polish-ui/run-screen-polish.sh <dir>` | **FAIL — 2 PASS / 6 FAIL** (exit 1), byte-for-byte equivalent failure pattern to base. G1 Blank start PASS at both viewports. |
| Evidence leak check | `grep -E "/s/[0-9a-f]{64}/"` over `/home/jer/Development/CCF-Multi-2D-FloatingTutorial-Evidence-20261202/` logs/JSON | **PASS** — zero capability URLs leaked. |
| Reviewer extra checks | Standalone Chromium probes outside repo: 820×720 narrow layout (open & collapsed), blank-start Learn + lesson start, `controls` fast-path highlights, R3 batch add + approved-plan guard, and unmark-Crop-with-draft | **PASS** on 820×720, blank-start, `controls`, and R3 guards; uncovered **D-1** (Low) on unmark-Crop-with-draft. |

### Key independent measurements from `drive-floating-tutorial.mjs`

- **1920×1080:** card `360×469` at `(8, 182)`, right edge `368.0 ≤ #side left 1600.0`, `0 px²` overlap with `#side`, `#tree-panel`, `#inspector-body`; Tree pane height `1030 px = 1030 px` available; 4/4 click-through probes hit `#map`/`crown`; minimise shrinks to `36 px` bar and restores to `469 px`; Crop mark unlocks 5/5 ticks in `328 ms` (including server round trip).
- **1280×720:** card `340×454` at `(8, 178)`, right edge `348.0 ≤ #side left 990.0`, `0 px²` overlap with `#side`, `#tree-panel`, `#inspector-body`; Tree pane height `670 px = 670 px` available; 3/3 click-through probes hit `#map`/`crown`; Crop mark unlocks 5/5 ticks in `325 ms`.
- **820×720 (reviewer extra probe):** inspector open → card `340×488` at `(8, 144)` (`right 348`), `#inspector-toggle` at `(490, 60)` (`0 px²` overlap, `toggleReachable: true`); inspector collapsed → card `340×488` at `(8, 144)`, `#inspector-toggle` at `(778, 60)` (`0 px²` overlap, `toggleReachable: true`).

---

## 3. Ruling on L-1 (`tests/fullscreen-layout-ui` Single 1920 Failure)

**Ruling: Pre-existing driver race in `tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs`, NOT a defect introduced by the Crop Tree gate, and NOT a landing blocker.**

Code-level and artifact proof:
1. Marking or unmarking a Crop Tree (`api/multi/crop/mark`, `api/multi/crop/unmark`) increments `planStateRevision`, which changes `currentFence()` (`src/Ui/multi/api.js:6-9`) and invalidates `competitionTag()`.
2. When `publishPayload()` (`api.js:762-769`) applies the response to the driver's third `#crop-button` click (`unmark → mark`), it synchronously updates `state.view` (so `cropTreeIds` **already contains** the selected tree), sets `state.competition = null` (`api.js:763`), calls `hooks.renderAll()` (replacing `#competition-content` with `"Reading competition…"` and **zero** `input[data-draft]` checkboxes in the DOM), and starts an asynchronous `hooks.refreshCompetition()` request (`api.js:769`).
3. `run()` then exits `finally { state.busy = false }` (`api.js:816`) **before** `api/multi/competition` responds.
4. The unchanged driver (`tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs:374-382`) waits only for `cropTreeIds.includes(selectedId()) && !st.state.busy` — it does **not** wait for `#competition-content input[data-draft]` to re-render. Immediately at line 378 it queries `input[data-draft]`, gets `[]` while `"Reading competition…"` is on screen, loops 0 times, satisfies `pending.length >= 0` (`comps.length === 0`) at line 382, sleeps 500 ms (during which `refreshCompetition()` finishes, explaining why `fullscreen-layout/1920x1080-panel-open.png` shows `Rack 3 · Tree 114` marked `C · Retained...` with all 5 checkboxes unlocked and 0 selected), and then fails at line 404 when `#approve` is absent.
5. Because `state.competition = null` empties the checkbox list synchronously inside `publishPayload()` on **both** base and feature, and `cropTreeIds` already includes `targetTreeId` when the `waitFor` predicate turns true (making `competitorCropGateActive()` immediately `false`), Lane B's Crop Tree gate neither introduces nor widens this race.
6. The reviewer reproduced `fullscreen-layout-ui` **3/3 consecutive clean passes** (in addition to the implementer's 3/3 clean reruns). Follow-up hygiene (outside Lane B's file fence): add a wait for `input[data-draft]:not(:disabled)` after the Crop toggle sequence in `drive-fullscreen-layout.mjs`.

---

## 4. Base-Comparison Verdict (`e2fcc768` vs. `ae6328b2`)

The reviewer archived the untouched base commit `e2fcc76812f2f82737c10a3c2844a719eaa9ec64` into an isolated temporary repository, built `SitkaP1.Ui.csproj -c Debug` (0W/0E), and ran both unchanged suites against the base build.

| Suite / Mode | Base (`e2fcc768`) | Feature (`ae6328b2`) | Verdict |
|---|---|---|---|
| `tutorial-flow-fix` `intro` (1920 & 1280) | **FAIL** (`Timeout waiting for [data-pane-button="learn"] visible and usable`) | **FAIL** (identical error) | **Pre-existing on base.** Commit `e2fcc768` merged Blank Start (which hides `#side` and its tabs until a woodland exists or Learn is opened) after `e247a22a` added `intro`, so pressing Escape on Page 3 leaves `[data-pane-button="learn"]` hidden on base too. |
| `tutorial-flow-fix` `single` (1920 & 1280) | **PASS** | **PASS** | No regression. |
| `tutorial-flow-fix` `multi` (1920 & 1280) | **PASS** (base total: 91 pass / 2 fail) | **FAIL** (`Timeout waiting for competitor ranks`; feature total: 79 pass / 4 fail) | **Intentional break by design (R3) — ACCEPTABLE.** Verified at `tests/tutorial-flow-fix/drive-tutorial-flow.mjs:375-380`: the test explicitly calls `addCompetitors(1)` on `fourth` and `fifth` *before* marking them as Crop Trees (`// Release two more trees BEFORE marking them as Crop Trees`). R3 explicitly prohibits selecting/adding competitors until the inspected living tree is a Crop Tree. Because `tests/tutorial-flow-fix/**` is fenced, leaving it untouched in Lane B is mandatory; it should be updated post-integration. |
| `screen-polish-ui` G1 Blank start (1920 & 1280) | **PASS** | **PASS** | No regression; zero default-stand flash preserved. |
| `screen-polish-ui` `main` & `learn` (G2–G5) | **FAIL** (`cannot click [data-tutorial-opening="guided"] (not rendered)`; `#inspector-toggle (covered at its centre)`; `[data-tutorial-start="01-reading-releasing"] (covered at its centre)`) | **FAIL** (identical 2 PASS / 6 FAIL pattern) | **Pre-existing on base.** `drive-screen-polish.mjs` predates the 3-page introduction merged in `e247a22a`. Additionally, its `dockOk` helper (`drive-screen-polish.mjs:251`) enforces `!s.overlapsMap`, which R1 intentionally supersedes. Needs post-integration update outside Lane B's fence. |

**Base-comparison verdict:** All implementer claims about base failures and the designed `multi` break are **independently verified and acceptable for integration**.

---

## 5. Screenshot Inspection (Visual Audit)

The reviewer opened and inspected all three PNGs in `/home/jer/Development/CCF-Multi-2D-FloatingTutorial-Evidence-20261202/` (and confirmed identical visual output from the reviewer's own run):

1. `floating-tutorial-full-inspector-1920x1080.png`:
   - Tutorial card floats top-left over the map beneath the action/lens/tools/status pills (`Tutorial · Step 3 of 13`, `Minimise` button), with dark woodland backdrop, gold border, shadow, and rounded corners.
   - Entirely left of `#side`; zero overlap with `#tree-panel` / `#inspector-body`. Tree inspector fills 100% of panel height.
   - `Retain as Crop Tree` is clearly gold-highlighted with `NEXT` pill badge.
   - Separate `Fell this tree` button with icon and explanatory note sits directly beneath it.
   - Competitor list shows the dashed gold gate box (`Mark this tree as a Crop Tree first to select and fell its competitors.`), 5 disabled dashed rows, 5 disabled dashed numbered map buttons, and disabled `Add selected to Fell plan` with `Locked until this tree is a Crop Tree.`.
2. `crop-tree-button-highlight-1920x1080.png`:
   - Rack 2 · Tree 76 selected; `Retain as Crop Tree` visibly gold-highlighted with ring, warm fill, glow, and `NEXT` badge; floating card entirely over the map; competitor gate cleanly locked.
3. `competitor-gate-locked-vs-unlocked-1280x720.png`:
   - Genuine two-panel composite (`LOCKED` left vs. `UNLOCKED` right) at 1280×720.
   - Left (`LOCKED`, Step 3 of 13, R1-71): `Retain as Crop Tree` gold-highlighted, `Fell this tree` visible, exact gate sentence above 5 disabled dashed rows, `Add selected to Fell plan` disabled.
   - Right (`UNLOCKED`, Step 5 of 13, R2-76 marked `C · Retained`): `Fell this tree` hidden, gate note gone, 5 unlocked solid competitor rows with rank 1 (`R2-74`) checked, `Add selected 1 to Fell...` enabled and gold-highlighted with `NEXT` badge. Card bottom clears the bottom-left legend bar cleanly.

---

## 6. Per-Requirement Verification Matrix

| Req | Requirement Summary | Status | Evidence |
|---|---|---|---|
| **R1.1** | Remove split-column stacking; full panel height for `#pane-tree` / `#pane-plan` at 1920×1080 & 1280×720 | **PASS** | `#tutorial-dock` moved out of `#side` into `.ov-top-left` (`multi.html:574`); `#side` has 0 tutorial children; Tree pane `1030/1030 px` (1920) and `670/670 px` (1280); verified in G1 and screenshots. |
| **R1.2** | Float over map, top-left below action bar, ~340–380 px at 1920, fits 1280×720 without covering `#side`, dark-woodland panel language | **PASS** | `360×469` at `(8,182)` at 1920 (`right 368 ≤ 1600`); `340×454` at `(8,178)` at 1280 (`right 348 ≤ 990`); dark woodland `rgba(15, 30, 24, .95)`, `--gold` border, shadow, `10px` radius (`multi.css:1259`). |
| **R1.3** | Permanently visible while lesson runs (including during tree inspection); `pointer-events: none` wrapper, `auto` on card; map clicks outside card land | **PASS** | `.map-overlay` has `pointer-events: none`, `.ov-top-left > .tutorial-dock` has `pointer-events: auto`; G1 probes hit `#map`/crowns and a real crown click level with the card selects that tree. |
| **R1.4** | Quick collapse/minimise toggle (session-only, no simulation state) | **PASS** | `#tutorial-dock-toggle` collapses to `36 px` bar showing step progress + prompt, persists only in `sessionStorage` (`ccf.multi.tutorialDockCollapsed`), restores cleanly (G1). |
| **R1.5** | Preserve `#tutorial-dock`, `#learn-step`, `#learn-then-now`, `#pane-learn`, `data-tutorial-active`; `tutorial/**` untouched | **PASS** | All IDs and semantics intact; `git diff` confirms zero edits under `src/Ui/multi/tutorial/**`. |
| **R1.6** | Blank-start rules and `≤820 px` narrow layout preserved; collapse toggle reachable | **PASS** | Blank-start G1 passes; reviewer live probe confirmed Learn open/collapse/lesson-start on blank start and `0 px²` overlap with `#inspector-toggle` at `820×720` (both open and collapsed). |
| **R2.1** | One reusable yellow-gold highlight style (`--gold`/`--gold-edge` family), ring + warm fill + subtle pulse/glow, readable at 1280×720, not colour-only | **PASS** | `[data-next-action]` uses `3px solid var(--gold-edge)`, warm fill, glow, `prefers-reduced-motion`-guarded pulse, visible `"Next"` CSS pill (`::after`), `data-next-action`, and `aria-describedby="next-action-cue"` (`multi.css:1279-1291`, G2). |
| **R2.2** | Observation-only in `main.js` (`#learn-step [data-tutorial-step]`, `#tutorial-dock[data-tutorial-active]`); no tutorial internals mutated | **PASS** | `syncTutorialDock()` → `refreshNextAction()` reads DOM attributes and existing store/pane state only (`main.js:563-724`). |
| **R2.3** | Mapping for `trees`, `crop`, `mark`, `wave1`, `execute1`, `advance1`, `compare1` and later steps (`wave2`, `advance2`, `wave3`, `finalReview`, plus `controls` steps) | **PASS** | `NEXT_ACTION_BY_STEP` covers all 13 Tutorial 1 steps + 6 `controls` steps (`main.js:682-702`); G2 verified live through `observe`→`wave2`, and reviewer verified `controls` steps live. |
| **R2.4** | Clears when paused/finished/inactive or when step advances; single primary highlight; tab-first ordering | **PASS** | Every `refreshNextAction()` clears all other `[data-next-action], .next-action` nodes; `body:has([data-next-action]) .tutorial-spotlight:not([data-next-action])` mutes competing runner outlines; G2 verified pause clearing and tab-first transitions (`tab:plan` → `#approve` → `#execute`, `tab:learn` → `#learn-then-now`). |
| **R3.1** | Exact sentence above disabled competitor list when inspected living tree is not a Crop Tree; ticks and competitor Add disabled; `#competitor-crop-gate` + `aria-describedby` | **PASS** | Exact text `Mark this tree as a Crop Tree first to select and fell its competitors.` in `#competitor-crop-gate` above `ol.comp-rows[aria-describedby="competitor-crop-gate"]`; all ticks, map rank buttons, and `#add-button` disabled (`panels/fell-draft.js:47-156`, G3). |
| **R3.2** | Immediate unlock on Crop mark without reload or re-selection | **PASS** | `publishPayload` updates `cropTreeIds` and re-renders; ticks and Add unlock in the same selection (~325–328 ms incl. server round trip, G3). |
| **R3.3** | Separate `"Fell this tree"` button on any living non-Crop Tree; queues exactly one pending Fell order only through Pending → Approve → Execute; keeps guards | **PASS** | `#add-reference` promoted to `.secondary.fell-self-button` labelled `Fell this tree` (`multi.html:785`, `panels/inspector.js:204-208`); calls existing `onAddReference` → `addSequence([treeId])` → `api/multi/pending/add`; G3 verified 1 `PendingFell` order (0 felled, no approval); reviewer verified `WorkPlanAlreadyApproved` guard. |
| **R3.4** | No regression to Crop-Tree release flow, blocked reasons, approved-plan lock, batch add, per-order removal, ID/quote handling | **PASS** | Verified via G3, `fullscreen-layout-ui` (3/3), `tutorial-flow-fix` `single`, and reviewer R3 regression probe. |
| **Constraints** | No JS forestry/money math, 9-method `MapRenderer` contract intact, `"rack"` not `"lane"` in player text, no new packages, Woodland/Trees tabs untouched | **PASS** | Verified by full diff inspection, `module-graph.mjs`, and `git diff` fence check. |

---

## 7. Defects & Findings

| ID | Severity | File | Observed Behaviour | Why It Matters |
|---|---|---|---|---|
| **D-1** | **Low** (non-blocking) | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js:82` (`renderCompetition`) + `main.js:761-776` (`renderAll`) | If a player marks a Crop Tree, ticks 2 competitors into the local draft, and then clicks **Remove Crop designation** without clearing the draft first, `#map-status` remains stuck showing `"Reference R1-125 · 2 draft choices"` even though the Tree panel shows `0 selected · draft only`, all checkboxes are unchecked/disabled, and `#add-button` is disabled. Verified live in Chromium (`edge-check.mjs`). | `renderStatus()` (`main.js:761`) and `buildMapFrame()` (`main.js:768`) read `draftOf(areaId)` *before* `renderCompetition()` (`main.js:776`) clears `state.drafts[areaId]`. Moving the non-Crop draft clear into `reconcileDrafts()` (`fell-draft.js:195-215`, which runs before `renderAll()`) fixes the stale status pill in two lines. Zero safety/gating impact (`#add-button` and ticks remain locked). |
| **D-2** | **Info / Minor** (non-blocking; disclosed as L-6) | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:661-662` (`planControl`) | `planControl()` checks `dialog && dialog.open` to highlight `#execute-confirm`, but clicking `#execute` opens `#execute-dialog` without invoking `refreshNextAction()`, so the highlight remains on `#execute` behind the modal during confirmation (confirmed in G2 INFO log at both viewports). | Harmless dead branch during normal click flow; R2.3 only requires highlighting Work Plan → Approve → Execute. Either wire `refreshNextAction()` when opening `#execute-dialog` or remove the unused branch in a future cleanup. |

### Non-Lane-B / Pre-existing Operational Notes (for integration tracking)
- **Outdated fenced suites:** Post-integration follow-up should update (a) `tests/tutorial-flow-fix/drive-tutorial-flow.mjs` (`multi` mode to reflect R3, and `intro` Blank-Start tab check), (b) `tests/screen-polish-ui/drive-screen-polish.mjs` (3-page intro flow and R1 floating-dock expectation), and (c) `tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs` (wait for `input[data-draft]:not(:disabled)` after the Crop toggle sequence to eliminate the pre-existing race L-1).
- **Pre-existing UI polish items (L-4, L-5):** The floating card partially covers the `Rack 1` label pill on the fitted map (mitigated by Minimise), and `"Add selected to Fell plan"` / `"Clear"` overlap at 290–320 px inspector width is pre-existing from base.

---

## 8. Final Decision

- **Feature branch reviewed:** `feat/multi-2d-floating-tutorial-ux-20261202-v1` at `ae6328b24adaf8d32c54f68c1fa7b1396947349d`
- **Base verified:** `origin/integration/2d-sim` = `e2fcc76812f2f82737c10a3c2844a719eaa9ec64`
- **Blocking defects:** None.

INTEGRATION DECISION: APPROVE — All R1–R3 requirements, build/module/fence gates, screenshot checks, and base comparisons pass; L-1 is a pre-existing fullscreen driver race and only two non-blocking minor follow-ups were found.
