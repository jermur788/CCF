# Independent Review: Stage 1 Tutorial, Sitka Forms and Habitat Guidance

INTEGRATION DECISION: APPROVE

| Field | Value |
| --- | --- |
| Reviewer | Gemini 4 Neon, medium effort, standard speed, fresh read-only thread |
| Review branch | `review/multi-2d-s1-ui-tutorial-forms-encyclopedia-20261221` |
| Reviewed feature branch | `feat/multi-2d-s1-ui-tutorial-forms-encyclopedia-20261221` |
| Reviewed feature SHA | `3cba3cc469e2f0eaffc9b257fb5a24d373763565` |
| Assigned base SHA | `c9fc0c1228bea4c7cf71cd067bb0486d67628837` |
| Gate | G2 Acceptance / G3 Measurement Integrity (2D UI, tutorial, forms, Encyclopedia, JS tests) |
| Reference Core DLL SHA-256 (before & after) | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

## Scope, File-Fence and Privacy Audit

- `git diff --check c9fc0c1228bea4c7cf71cd067bb0486d67628837..3cba3cc469e2f0eaffc9b257fb5a24d373763565`: 0 errors.
- `git diff --name-status c9fc0c1228bea4c7cf71cd067bb0486d67628837..3cba3cc469e2f0eaffc9b257fb5a24d373763565`: 25 files total, all strictly inside the assigned fence:
  - 14 UI files under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/{main.js,store.js,multi.css,map/**,panels/**,tutorial/**,encyclopedia/**}`.
  - 10 JS/browser test files under `Tools/MultiRackSitkaP1Lab/tests/**`.
  - 1 handoff file: `Docs/Handoffs/MultiRack-Simulation-20261221/s1-ui-tutorial-forms/IMPLEMENTATION.md`.
- No C#, Core, Unity, launcher, package, save-schema, or coordination edits.
- No forestry or ecological maths added in JS: every stem form, candidate list, proposal ID, structural reason, and shortfall comes from Core DTOs.
- Privacy audit on committed diff and commit messages: zero personal names, usernames, or host paths.
- Pinned read-only `.p0ref/SitkaLab.Core.dll` was never rebuilt; SHA-256 matched `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after all build, Node, and browser runs.

## Independent Verification Runs

All commands from `IMPLEMENTATION.md` were reproduced from `Tools/MultiRackSitkaP1Lab` using isolated ephemeral servers (never touching ports 34567, 33767, 43649, or 46593) and an external temporary evidence directory:

| Check | Command | Result |
| --- | --- | --- |
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS — 0 warnings, 0 errors |
| Module graph | `node build/2d-gate/module-graph.mjs` | PASS — 48 reachable modules, acyclic, 1 module script tag |
| Stage 1 ladder, walk, field tags, wave 4 | `node --test tests/tutorial-stage1-ladder/ladder.test.mjs tests/walk-rack/flow-a.test.mjs tests/wave2b-wolf-tree-tags/field-tags.test.mjs tests/wave4-stage1-fixes/wave4.test.mjs` | PASS — 34 passed, 0 failed |
| Candidate cycling | `node tests/candidate-cycling/candidate-cycling.test.mjs` | PASS — 81 passed, 0 failed |
| Encyclopedia | `node tests/encyclopedia/encyclopedia.test.mjs` | PASS — 30 passed, 0 failed |
| Sitka form selection golden | `node tests/view25d-sitka-variations/test-selection-golden.mjs` | PASS — 8 assertions passed, 0 failed |
| Sitka packed forms (Node) | `node tests/view25d-sitka-variations/test-forms-node.mjs` | PASS — 16 assertions passed, 0 failed |
| Extend preview rings & proposal lines | `node tests/extend-treatment/test-extend-preview-rings.mjs` | PASS — 21 assertions passed, 0 failed |
| Extend treatment API | `node tests/extend-treatment/extend-treatment-api.mjs` | PASS — 92 passed, 0 failed |
| Targeted Node contract total | Sum of the 7 suites above | **282 passed, 0 failed** |
| Headless Chromium walkthrough (4 runs) | `CCF_ANGLE=gl node tests/walk-rack/drive-flow-a.mjs "$EVIDENCE"` | **4 PASS, 0 FAIL** (`1920-browser`, `1920-bridge`, `1280-browser`, `1280-bridge`), zero console/page/HTTP/WebGL errors, zero horizontal overflow, clean server shutdown |

Skipped as instructed: Unity, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, full `2d-gate.sh`, and Windows Edge (`edge-extend-treatment.mjs`).

## Code and Rendered UI Inspection

1. **Fresh 246-tree stand & API `sitkaVisualForm` pipeline:**
   - Verified 246 living stems (123 per rack) across `extend-treatment-api.mjs` and all 4 browser runs.
   - `main.js` forwards `tr?.sitkaVisualForm ?? item.sitkaVisualForm` into `MapFrame`; `map/contract.js` documents it; `map/view25d/geometry.js` (`pickSitkaForm`) uses `sitkaVisualForm` whenever present and falls back to the legacy designation/hash rules only when absent; `map/view25d/turntable.js` copies `sitkaVisualForm` into `treeRecord` and renders Stand Inspection directly from the stand's `assetRecords`.
   - Verified in Node (`test-forms-node.mjs`) and live Chromium (`drive-flow-a.mjs`) that marking and unmarking Crop and Habitat toggles only the management rings with identical trunk/crown matrices, yaw, bark colour, and foliage colour.
   - Fresh observed forms match requirements: `R1-99` `CropInterior`, `R1-93` `Wolf`, `R1-122` `Wolf`, `R2-13` `Forked`.
2. **Stage 1 six focused beats (code + 1920×1080 and 1280×720 screenshots):**
   - **Beat 1 (`crop`):** `releaseExample` highlights `R1-99` (`Good first example · R1-99`); prompts clicking the tree, reading the Tree tab, and retaining it as Crop Tree. No `G`, `Tab`, or halo mentions and no early candidate overlays.
   - **Beat 2 (`mark`):** Points to unshielded `#1 R1-93` (`R1-93 · #1 · coarse branching ● level`). `lessonIcons('release', ...)` explains only the visible stem and relative crown icons for the selected tree and its visible rivals.
   - **Beat 3 (`habitat`):** Single green halo spotlights `R1-122` during this step only (`[data-habitat-example]` filter in `main.js`), explains its coarse-branching and Habitat shield icons, and links directly to `Stem Form & Habitat Icons`. Verified that the full Habitat candidate list is restored outside this step, and that `main.js` handles single-item Habitat `Tab` / `Shift+Tab` selection and focus cleanly both inside and outside the tutorial while keeping `candidate-cycling.js` untouched outside the fence.
   - **Beat 4 (`rack1-framework`):** Switches to Crop Candidates (gold halos), shows the single `Fast rhythm` block (`Tab`, `C or right-click`, `1–5`, `Spacebar`, `Shift+Tab`) to complete 4 Rack 1 releases.
   - **Beat 5 (`walk-mark`):** Optional Rack 1 3D walk sets `HabitatTree: 0` (`CropTree: 1`, `PendingFell: 2`); both the live bridge run (with receipt shown and clear) and the browser Overhead fallback advance via `Continue` without locking or requiring an additional Habitat mark.
   - **Beat 6 (`rack2-thinning`):** Extend Treatment from Rack 1 to Rack 2 displays matching Crop proposals, the green dashed Habitat ring, structural per-proposal reasons (`R2-13 · Forked stem`), `Inspect R2-13` camera focus (`hooks.focusProposal`) without switching source or leaving preview, honest shortfall copy (`habitatProposalLines`), copy contrasting `R2-13`'s persistent fork (two leaders) against `R1-122`'s thick side branches on one main trunk, and optional 3D walk of Rack 2. The combined Work Plan stays safe and unapproved until explicit Approve and Execute.
3. **Encyclopedia `Stem Form & Habitat Icons` page:**
   - Verified in code (`encyclopedia/topics.js`, `encyclopedia/panel.js`, `map/map-key.js`), `encyclopedia.test.mjs`, `field-tags.test.mjs`, and 1920×1080 / 1280×720 screenshots.
   - Renders all 10 live inline SVG icons (`Straight bole`, `Minor sweep`, `Coarse branching`, `Forked stem`, `Trunk cavity`, `Above ▲`, `Level ●`, `Below ▼`, `Crop shield`, `Habitat shield`) with plain-English timber/wildlife lines matching the accessible `<title>` and `aria-label` on every Tree tab (`#insp-form`) and Competitors (`.comp-rows`) badge.

## Findings

No blocking or material defects were found.

- **[Info / Non-blocking] Empty-string guard in `pickSitkaForm`**: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js` checks `if (sitkaVisualForm != null) return sitkaVisualForm;`. Current Core DTOs only emit valid form names or `null`, and `buildStandScene` guards `if (displayForm)` so an empty string would not crash, but checking non-empty string explicitly would be slightly more defensive if a synthetic caller ever passed `""`.
  - Reproduction: Inspect `pickSitkaForm` in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js`.
- **[Info / Non-blocking] Unrun Windows Edge driver**: `Tools/MultiRackSitkaP1Lab/tests/extend-treatment/edge-extend-treatment.mjs` had its expected living-tree counts updated from 252 to 246 (123 per rack) to match the fresh stand, and was not executed on this Linux review host (consistent with `IMPLEMENTATION.md`).
  - Reproduction: Inspect `git diff c9fc0c1228bea4c7cf71cd067bb0486d67628837..3cba3cc469e2f0eaffc9b257fb5a24d373763565 -- Tools/MultiRackSitkaP1Lab/tests/extend-treatment/edge-extend-treatment.mjs`.

## Verdict

INTEGRATION DECISION: APPROVE

All required builds, module-graph checks, targeted Node suites (282/282), headless Chromium walkthroughs (4/4 across 1920×1080 and 1280×720 in browser and bridge modes), UI inspections, code audits, and file-fence/privacy checks passed cleanly with zero regressions. Review branch is ready for coordinator ledger/cleanup and authorised integration; stopped before merging.
