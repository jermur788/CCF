# Independent Re-Review (Cycle 1) — MULTI-2D-TUTORIAL-INTRO-FLOW-FIX-20261201

| Item | Value |
|---|---|
| Task ID | `MULTI-2D-TUTORIAL-INTRO-FLOW-FIX-20261201` |
| Scope | Narrow re-review (cycle 1): repaired area (F-01..F-04) and mandatory G2 gate base-equivalence question |
| Base SHA | `91ea2a666d112c2e9a568bbe40f6dc9aafcebf56` (`origin/integration/2d-sim`) |
| Prior reviewed candidate | `db89557adb0a1d20dc35284ed8e583d1adc0be63` |
| Repaired candidate SHA | `09c542ef145f266a7f7c503e375a80eb0e5e4085` (`origin/feat/multi-2d-tutorial-intro-flow-fix-20261201-v1`, append-only on `db89557a`, no amend / no force push) |
| Prior review | `bf40fd8d1d558f593ad09d7e04cdc44cdd6feec1` (`INDEPENDENT-REVIEW.md`, `NEEDS CHANGES`) |
| Review workspace / branch | `/media/jer/Files/CCF-Multi-2D-TutorialFlowFix-Review-20261201` / `review/multi-2d-tutorial-intro-flow-fix-20261201-v1` |
| Re-review evidence folder | `/home/jer/Development/CCF-Multi-2D-TutorialFlowFix-Evidence-20261201/review-cycle-1` |
| Toolchain observed | `.NET SDK 8.0.133`, `Node v26.14.0`, `/usr/bin/chromium` (`Chromium 156.0.8078.79 for Linux Mint`; Edge not installed on host) |

---

## 1. Diff, fence, and visual verification

### Candidate ancestry and file fence

- `git rev-parse origin/feat/multi-2d-tutorial-intro-flow-fix-20261201-v1` → **`09c542ef145f266a7f7c503e375a80eb0e5e4085`** (exact match).
- `git log --oneline 91ea2a66..09c542ef` confirms exactly two commits: `db89557a` followed by append-only repair commit `09c542ef`.
- `git diff --name-status 91ea2a66..09c542ef` returns the **exact same 7 paths** as cycle 0 (0 forbidden paths touched, 0 new `.js` modules under `src/`):
  1. `A Docs/Handoffs/MultiRack-Simulation-20261201/tutorial-flow-fix/IMPLEMENTATION-HANDOFF.md`
  2. `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/checks.js`
  3. `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js`
  4. `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js`
  5. `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js`
  6. `A Tools/MultiRackSitkaP1Lab/tests/tutorial-flow-fix/drive-tutorial-flow.mjs`
  7. `A Tools/MultiRackSitkaP1Lab/tests/tutorial-flow-fix/harness.mjs`
- `git diff --name-status db89557a..09c542ef` touches only 3 files inside the fence: `IMPLEMENTATION-HANDOFF.md`, `runner.js`, and `drive-tutorial-flow.mjs`. `tests/ui-smoke-multiarea.sh`, `build/**`, `src/Ui/multi/multi.html`, and every other forbidden path are completely untouched across `91ea2a66..09c542ef`.
- Checked `src/Ui/multi/multi.html:1332-1336`: `<dialog id="tutorial-opening">` has exactly three static children (`tutorial-opening-title`, `tutorial-opening-actions`, `tutorial-opening-note`). `runner.js:455-460` replaces them with `(title, <div id="tutorial-intro-body">, actions, note)` via `dialog.replaceChildren(...)`, preserving exact order without dropping any element.

### Screenshot visual inspection

Opened and inspected both the implementer's captures and freshly reproduced `review-cycle-1/` captures:
- `crop-release-progress-1920x1080.png` (new): Verified at 1920×1080. The right-hand Learn pane displays `Step 6 of 13`, heading `Mark & release 4–6 Crop Trees across both racks.`, prompt text, `Show me how`, `Why does this matter?`, `Waiting for this to happen in the woodland...`, and the two live progress bullets clearly rendered, legible, and cleanly wrapped without overflow or overlap:
  - `Crop Trees marked: 3 of 4`
  - `Trees chosen to fell (in the Work Plan or already felled): 3 of 4`
  followed by `These counts update as you work. Aim for 1–2 trees to fell around each Crop Tree.` The top-right tab shows `Work Plan 3`, and the map shows 3 marked Crop Trees (2 in Rack 1, 1 in Rack 2) with 3 `PENDING` felling badges.
- `intro-page1-1920x1080.png`: Clean Page 1 of 3 modal (`What is continuous-cover forestry?`, `PAGE 1 OF 3`, 4 bullets, `Next` focused, no `Back`, no start choices, revisit note at bottom).
- `crop-release-step-advanced-1920x1080.png`: Unchanged in purpose and clean (`Step 8 of 13`, `Advance 4–5 years to let the woodland respond.`, `Work Plan 0`, Then vs. Now `Living trees 288 -> 280`, `Crop Trees 1 -> 6`, `Read the introduction` link).

### Handoff accuracy

- Compared `IMPLEMENTATION-HANDOFF.md` §7 item 1 against `Tools/MultiRackSitkaP1Lab/tests/tutorial-part1-ui/drive-tutorial-part1.mjs:646-651` (`openGuided`). Verified accurate: `openGuided` immediately clicks `[data-tutorial-opening="guided"]` on Page 1 without clicking `#tutorial-intro-next` twice, so `group3` will indeed fail until that outside-fence suite is updated.
- Verified the new `## Repair cycle 1 (post-review)` section states the `tests/ui-smoke-multiarea.sh` failure (`300 passed, 1 failed`, `J99` on `#area-switch`, unexecuted post-438 witness checks, blocked G2 status) accurately and without overstating pass status.

---

## 2. Independent reproduction commands and exact results

All runtime checks were executed from fresh, clean `git archive` extracts (`/tmp/ccf-rereview-cand-09c542ef` for `09c542ef` and `/tmp/ccf-rereview-base-91ea2a66` for `91ea2a66`, each initialized with clean `git status` and the verified `.p0ref/SitkaLab.Core.dll`, then deleted after verification). The feature lane and `CCF-Primary` were not modified.

| # | Target | Command | Exact Result |
|---|---|---|---|
| 1 | Candidate `09c542ef` SDK | `dotnet --version` | **`8.0.133`** |
| 2 | Candidate `09c542ef` Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **`Build succeeded. 0 Warning(s), 0 Error(s)`** (`16.33s`) |
| 3 | Candidate `09c542ef` Debug build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` | **`Build succeeded. 0 Warning(s), 0 Error(s)`** (`11.98s`) |
| 4 | Candidate `09c542ef` module graph | `node build/2d-gate/module-graph.mjs` | **`MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag`** |
| 5 | Candidate `09c542ef` acceptance driver | `node tests/tutorial-flow-fix/drive-tutorial-flow.mjs /home/jer/Development/CCF-Multi-2D-TutorialFlowFix-Evidence-20261201/review-cycle-1` | **`OVERALL: PASS (129 passed, 0 failed)`**, exit `0`. Per-viewport: **1920×1080: 65 passed, 0 failed**; **1280×720: 64 passed, 0 failed**. All 6 `review-cycle-1/*-events.json` files are `[]`. |
| 6 | Candidate `09c542ef` G2 UI smoke | `DOTNET=/usr/bin/dotnet bash tests/ui-smoke-multiarea.sh .../review-cycle-1/ui-smoke-cand` | **`OVERALL: FAIL (300 passed, 1 failed)`**, exit `1`. `insertBefore` error is **gone**. `J01` passes; **`FAIL J99`** at `page-witness.mjs:438` (`byId('area-switch')` is `null`: `TypeError: Cannot read properties of null (reading 'querySelectorAll')`). |
| 7 | Base `91ea2a66` Debug build + G2 UI smoke | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug -v q` then `DOTNET=/usr/bin/dotnet bash tests/ui-smoke-multiarea.sh .../review-cycle-1/ui-smoke-base` | Debug build `0 Warning(s), 0 Error(s)` (`17.19s`). Smoke: **`OVERALL: FAIL (300 passed, 1 failed)`**, exit `1`. `J01` passes; **`FAIL J99`** at `page-witness.mjs:438` (`byId('area-switch')` is `null`: `TypeError: Cannot read properties of null (reading 'querySelectorAll')`). Normalized PASS/FAIL/error/summary diff vs candidate: **304/304 lines byte-identical**. |

---

## 3. Finding-by-finding verdict (F-01..F-04)

| Finding | Cycle 0 Severity | Cycle 1 Verdict | Verification Evidence |
|---|---|---|---|
| **F-01** (`runner.js` `dialog.insertBefore` breaking `ui-smoke-multiarea.sh`) | BLOCKER | **RESOLVED (code defect fixed inside fence)** | `runner.js:455-460` now uses `dialog.replaceChildren(...)` over the exact three static children of `#tutorial-opening` plus `#tutorial-intro-body`. In live `tests/ui-smoke-multiarea.sh` execution on `09c542ef`, `initTutorial()` succeeds cleanly and `J01` passes; the `insertBefore` TypeError is completely gone. Residual `J99` failure is pre-existing base drift (see §4). |
| **F-02** (no visual screenshot of rendered live progress card) | MINOR | **RESOLVED** | New `crop-release-progress-1920x1080.png` (both implementer's and review-cycle-1 capture) visually confirms `Step 6 of 13`, `"Crop Trees marked: 3 of 4"`, `"Trees chosen to fell (in the Work Plan or already felled): 3 of 4"`, guidance note, and clean alignment at 1920×1080, while `crop-release-step-advanced-1920x1080.png` remains unchanged. |
| **F-03** (`IMPLEMENTATION-HANDOFF.md` §7 item 1 misstated `tests/tutorial-part1-ui` `group3`) | MINOR | **RESOLVED** | Corrected accurately in place to state `group3` will also fail because `openGuided` (`drive-tutorial-part1.mjs:646-651`) clicks `[data-tutorial-opening="guided"]` on Page 1. |
| **F-04** (`drive-tutorial-flow.mjs` gaps: `fells` text formatting, `#learn-open`, `!alreadyStarter` guard) | MINOR | **RESOLVED** | `drive-tutorial-flow.mjs` now checks exact strings for both `crops` and `fells` lines including `' ✓'` at `>= 4`, tests Escape + top-bar `#learn-open`, and runs `alreadyStarterGuided` verifying `sessionId`, `workRevision`, `ecologicalYear`, `cropTreeCount`, `livingCount`, active step `advance1`, and dialog closure (129/0 total across both viewports). |

### New findings introduced by repair cycle 1

**None.** No regression, fence violation, or new defect was introduced by commit `09c542ef`.

---

## 4. Independent base-equivalence proof and residual G2 gate conclusion

### Static and dynamic proof

1. **Static proof on base `91ea2a666d112c2e9a568bbe40f6dc9aafcebf56`:**
   - `git grep -n "area-switch" 91ea2a66 -- Tools/MultiRackSitkaP1Lab/src/` returns **no matches** (`#area-switch` does not exist in `multi.html` or anywhere in `src/` on the base).
   - `git grep -n "area-switch" 91ea2a66 -- Tools/MultiRackSitkaP1Lab/tests/ui-smoke-multiarea.sh` confirms the page witness directly dereferences `byId('area-switch')` at **lines 1634, 1968, and 1988**.
   - `git log --oneline -S 'id="area-switch"' 91ea2a66 -- Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` identifies commit `7309c0ab51b9d4a17684105c6a581c74161c1284` (`feat(2d-fullscreen)`, spec R4: old navigation dock & rack chips deleted), merged into `origin/integration/2d-sim` at `91ea2a66`. `git merge-base --is-ancestor 7309c0ab 91ea2a66` exits `0`.
2. **Dynamic proof:**
   - Clean archive runs of `tests/ui-smoke-multiarea.sh` on base `91ea2a66` and candidate `09c542ef` produce **304/304 byte-identical** normalized PASS/FAIL/error/summary lines: both exit `1` with `OVERALL: FAIL (300 passed, 1 failed)` on the exact same `TypeError: Cannot read properties of null (reading 'querySelectorAll')` at `page-witness.mjs:438` (script line `1634`).

### Explicit gate classification

- **Classification: (b) Pre-existing defect of the base lineage (`91ea2a66`) outside this task's fence.** It is **not** a blocker introduced by or fixable inside candidate `09c542ef`. It must be routed to the owner of `tests/ui-smoke-multiarea.sh` (recommended: update the witness to the post-fullscreen rack-switching DOM introduced by `7309c0ab`) or `multi.html` on `integration/2d-sim`.
- **What `tests/ui-smoke-multiarea.sh` DOES cover before dying at witness line 1634 (300 passing checks):**
  - `M` (17): page asset/manifest provenance, 30-year steady thinning compact view (`M16`), hard payload ceiling 503 (`M17`).
  - `S` (8): ephemeral server startup checks.
  - `W` (262): backend HTTP API two-area workflow, guards, 409 refusals, Pass 2 biological Work Plan endpoints, Save/Load slots.
  - `Z` (12): clean SIGINT shutdown, empty stderr, unchanged workspace/git tree.
  - `J` (1 — `J01` only): Node VM module boot of `/multi` (confirming `runner.js` `initTutorial()` and MapRenderer seam contract assertions at lines 1559–1604 succeed) and initial boot `GET api/multi/stand` + `GET api/multi/view` + 171-row table render.
- **What `tests/ui-smoke-multiarea.sh` DOES NOT cover once it dies at witness line 1634 (≥63 unexecuted checks against `baseline-counts.json` `minPassed: 363`):**
  - All remaining `J` page-witness assertions (lines 1634–1659, 1967–2070): area switching, disclosure/flags text, non-Crop competition inspection, crown clicks & server hit-testing, Crop designation & release reason preview, combined 2-area Approve/Execute/receipt, Year-0-after-Execute truthfulness, Year+1 results, fail-closed unconfirmed-outcome lock & re-read recovery.
  - `F2a..` (lines 1661–1715): unpaired `stage4: null` unavailable UI & stale-fence refusal.
  - `R2a..` (lines 1717–1830): inspector scroll reset, Inspect Cell mode swap/overlay/Escape preservation, late `api/multi/hit` race discard.
  - `R3a..` (lines 1832–1965): loaded-session two-line competitor rows, post-Add dock card, dialog-only Escape preservation of in-flight map click.
  - `P2a..` (lines 2072–2281): interactive Plant/Shelter/SpotClear/ClearUndergrowth modes, draft previews, sequential-queue 409 partial recovery, Approve/Execute live SVG markers, PJ sapling inspection.
  - `S2a..` (lines 2283–2422): History drawer, Structure panel on-demand load & `null -> Unavailable`, Skip to Review `WorkPlanOpen` refusal & Year 4 advance, zero-history compact view pointer, stale structure/history race discards.
  - Final `pageErrors.length === 0` assertion (line 2424) and `J99` clean-exit check (line 2431).
- **Can the mandatory G2 gate (`build/2d-gate.sh`) be satisfied by ANY lane based on `91ea2a66`?**
  - **No.** `build/2d-gate.sh:652-667` requires `tests/ui-smoke-multiarea.sh` to exit `0` with `OVERALL: PASS`, `failed <= 0`, and `passed >= 363` (`build/2d-gate/baseline-counts.json:18-21`). Because base `91ea2a66` itself exits `1` with `300 passed, 1 failed`, **no lane branched from `91ea2a66` can satisfy Stage G2** until the base lineage's `#area-switch` witness drift is repaired.

### Decision rationale

All four cycle-0 findings (`F-01`..`F-04`) are cleanly resolved inside the authorized fence with zero new defects, zero build warnings/errors, clean module-graph pass (26 modules, acyclic), and 129/0 real-browser acceptance pass across 1920×1080 and 1280×720. Because zero concrete defects remain inside this task's fence and the residual G2 gate failure is an external pre-existing base-lineage blocker (requiring an `integration/2d-sim` / `tests/ui-smoke-multiarea.sh` fix before Stage G2 can turn green for any lane), this candidate is approved on its own scope, with the base-lineage G2 blocker explicitly flagged above for the integrator.

---

INTEGRATION DECISION: APPROVE
