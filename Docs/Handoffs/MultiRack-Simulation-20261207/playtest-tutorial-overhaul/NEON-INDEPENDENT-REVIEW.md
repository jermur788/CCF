# Independent Review — Playtest Fixes Lane 3: Scenario 1 Tutorial Overhaul

**INTEGRATION DECISION: APPROVE**

## 1. Reviewed Target & Provenance

- **Repository:** `https://github.com/jermur788/CCF` (`Tools/MultiRackSitkaP1Lab`)
- **Base Ref:** `132502461a7335a695f4e9de118347adb20bd85b` (`origin/integration/2d-sim` base pinned in packet; verified ancestor of candidate via `git merge-base --is-ancestor`)
- **Reviewed Feature Candidate:** `origin/feat/multi-2d-playtest-tutorial-overhaul-v1` @ `331b13908a4c9f2b60e7215edbc54f292a18983c` (product code commit `f65469951754e4957173165db03c5e93770ac528`; feature commit `330f2d9adf80baf1866d3de2f280711ba7393b8b`)
- **Review Branch Base:** `origin/review/multi-2d-playtest-tutorial-overhaul-v1` @ `5cc70251fe78436c679f50d2275a00c582017a7f`
- **Protected `origin/main`:** `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched)
- **Reviewer / Model:** Gemini 4 Neon
- **Freshness & Independence:** Fresh, separate review thread started directly from the review packet. No author conversation history was carried in. All source diffs, engine/UI callers (`Marteloscope.cs`, `main.js`, `map/view25d/adapter.js`), and build/test gates were inspected and executed independently in a clean detached worktree at `331b13908a4c9f2b60e7215edbc54f292a18983c`. No product files were edited; no nested reviewers were spawned; protected ports (`:33767`, `:43649`, `:46593`) were not touched.
- **Stop-Before-Merge Compliance:** Docs-only commit on `review/multi-2d-playtest-tutorial-overhaul-v1`; no merge into `integration/2d-sim` or `main`.

## 2. File Fence Check

`git diff --name-status 132502461a7335a695f4e9de118347adb20bd85b..331b13908a4c9f2b60e7215edbc54f292a18983c` reports exactly 12 files, all strictly inside the allowed lane fence:

- `A  Docs/Handoffs/MultiRack-Simulation-20261207/playtest-tutorial-overhaul/BUILDER-RESULT.md`
- `A  Docs/Handoffs/MultiRack-Simulation-20261207/playtest-tutorial-overhaul/REPAIR-RESULT.md`
- `A  Docs/Handoffs/MultiRack-Simulation-20261207/playtest-tutorial-overhaul/REVIEW-PACKET.md`
- `M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/encyclopedia/links.js`
- `M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/encyclopedia/topics.js`
- `M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/checks.js`
- `M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js`
- `M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js`
- `M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/02-next-generation.js`
- `M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js`
- `M  Tools/MultiRackSitkaP1Lab/tests/encyclopedia/encyclopedia.test.mjs`
- `M  Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs`

**Result:** PASS — zero edits to `src/Core/**`, `src/Ui/multi/panels/**`, `src/Ui/multi/map/**`, `main.js`, `store.js`, `multi.html`, `multi.css`, or `origin/main`.

## 3. Build, Module Graph & Test Gates

Executed on a clean detached worktree of `331b13908a4c9f2b60e7215edbc54f292a18983c` using pinned `~/.dotnet/dotnet` (SDK `8.0.134`, with verified `8.0.133` P0 Core reference `sha256=9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`) and real Linux `node` (`/home/jer/.local/node22/bin/node`, `v22.20.0`):

| Gate | Command | Result |
|---|---|---|
| Release build | `~/.dotnet/dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — Build succeeded, `0 Warning(s)`, `0 Error(s)` |
| Module graph | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **PASS** — `39 modules, acyclic, all reachable from main.js, 1 module script tag` |
| Intro contract | `node Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs` | **PASS** — `INTRO-CONTRACT-SUMMARY checks=128 failed=0` |
| Chapter 2 & thinning checks | `node Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs` | **PASS** — `45 tutorial-planting assertions PASS` |
| Encyclopedia & Chapter 1 flow | `node Tools/MultiRackSitkaP1Lab/tests/encyclopedia/encyclopedia.test.mjs` | **PASS** — `ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0` |

## 4. Independent Verification of Core Criteria & R1–R3 Repairs

### Pre-Execute 15.0% Thinning Warning
- **Code inspected:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/checks.js:348-373`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:612-628`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js:40-52`.
- **Verified behaviour:**
  - `reductionPercent(value)` rounds finite reductions to 1 decimal (`Number(value.toFixed(1))`), matching the Work Plan's 1-decimal display.
  - `thinningTotalReduction(snapshot, baseline)` compares `snapshot.planProjection.after.basalAreaM2PerHa` (when present) or executed `summaryOf(snapshot).basalAreaM2PerHa` against `baseline.basalAreaM2PerHa`, returning `null` if no baseline exists.
  - `renderThinningWarning` renders the warning (`role="status"`, `data-tutorial-thinning-warning="plan"|"executed"`) when `percent < minimum` (`< 15.0`) and returns `null` (clears) when `percent === null || percent >= minimum` (`>= 15.0`).
  - `thinningReductionReached` uses the same `reductionPercent` rounding, so `14.94%` (`14.9`) does not pass and triggers the warning, whereas `14.96%` (`15.0`) and `>= 15.0%` pass and clear the warning.
  - Copy explains the second harvest visit and contractor minimum fee (conditioned on `snapshot.economyEnabled === true`).

### R1 — Encyclopedia Link Whitespace Separation
- **Code inspected:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:693-698`.
- **Verified:** `how.append(' ', el('button', { ... class: 'link-button small-link tutorial-how-ency-link' ... }, CHROME.encyclopediaLink(howTopic.title)))` inserts an explicit `' '` text node before the inline button, preventing text concatenation (`...ticked).Read ...`) for screen readers and copy/paste. **PASS.**

### R2 — Crop Candidate Description Matches Engine Criteria
- **Engine inspected:** `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Marteloscope.cs:107, 221-222, 262-263`:
  - `CropCandidateTopDbhFraction = 0.20` (top 20% / largest fifth by DBH).
  - `bool cropCandidate = tree.DbhCm >= cropMinDbh && (vigor == CrownVigor.Dominant || vigor == CrownVigor.CoDominant) && quality == TimberQualityClass.ClassA;`
- **Tutorial copy inspected:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js:87` (`crop` step `note`):
  - `"Class A trees in the largest fifth of the stand by diameter, with dominant or co-dominant crowns"`.
- **Verified:** Exact match with the engine rule, guarded by `tests/encyclopedia/encyclopedia.test.mjs`. **PASS.**

### R3 — 2D vs. 2.5D Quick-Marking Distinctions
- **UI callers inspected:**
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:78-80, 115`: `onQuickMark: handleQuickMark` is mounted only on the 2.5D renderer (`view25d/adapter.js`), not on the 2D SVG renderer.
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js:25, 679-695`: `QUICK_MARK_ACTIONS = { 1: 'fell', 2: 'crop' }` dispatches middle-click (`button === 1`) for the selected tree in 2.5D.
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:1969-1975`: when `item.isCrop` and at least one top-5 competitor is ticked in the draft, `handleQuickMark` with `action === 'fell'` calls `onAdd()`, queuing the ticked competitors.
- **Tutorial copy inspected:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js:116` (`mark` step `how`):
  - `"Press 1 to 5 to tick or untick the numbered competitors, then middle-click your Crop Tree in the 2.5D Stand view to queue the ones you ticked—or click Add to Fell plan at the foot of the Tree tab (the button shows how many you have ticked)."`
- **Verified:** Accurately scopes middle-click quick-queuing to the 2.5D Stand view while preserving the `Add to Fell plan` path for both 2D and 2.5D, guarded by `tests/encyclopedia/encyclopedia.test.mjs`. **PASS.**

## 5. Findings

**BLOCKER:** None.  
**SHOULD:** None.  
**NIT:**

- **`N1` (NIT) — `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:594-601` (`renderProgress`):**
  - *Reachable case:* When raw basal-area reduction is in the narrow band `14.95 <= raw < 15.0` (which rounds to `15.0%` at one decimal), `renderThinningWarning` and `thinningReductionReached` treat `reductionPercent(raw)` as `15.0` (target met, warning cleared), while pre-existing `renderProgress` still compares unrounded `value < minimum` and prints `"just under 15%"` plus `CHROME.thinningGoalNote`.
  - *Impact:* Cosmetic only; does not block completion or contradict the warning/check verdict.
  - *Minimal optional follow-up:* Align `renderProgress`'s threshold comparison with `reductionPercent(value)` in a future cleanup if desired.

### Out-of-Fence Integrator Notes (Not Defects of Lane 3)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:1335-1349` (`NEXT_ACTION_BY_STEP`) still lists retired `compare1` and has no entries for `camera` or `growthResponse` (read-only steps still work via `step.showMe`; `main.js` is outside this lane's file fence).
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js:92` still renders `CI share` in the Competitors column header while tutorial/encyclopedia copy uses `crowding share` (`panels/**` is outside this lane's file fence).

## 6. Verification Gaps (`NOT TESTED`)

- Live browser / Playwright interactive run was **NOT TESTED** in this independent fast-gate pass; runtime verification is covered by the static/unit/contract suites (`128` intro contract checks, `45` Chapter 2 / thinning assertions, `29` encyclopedia / Chapter 1 checks), module-graph gate, and Release C# build.

## 7. Next Action

`origin/feat/multi-2d-playtest-tutorial-overhaul-v1` @ `331b13908a4c9f2b60e7215edbc54f292a18983c` is **APPROVED** for integration into `integration/2d-sim` by the integrator. Target hashes remain unchanged (`331b13908a4c9f2b60e7215edbc54f292a18983c`, base `132502461a7335a695f4e9de118347adb20bd85b`).
