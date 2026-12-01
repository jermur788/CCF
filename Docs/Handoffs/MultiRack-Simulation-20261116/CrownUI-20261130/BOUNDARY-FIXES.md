# CCF 2D Simulator (/multi) — Crown UI — Boundary fixes (R1, R3)

- **Task:** CCF-2D-CROWNUI-20261130. These are the boundary repairs after the second independent re-review: NEEDS CHANGES at
  `7ad83d2a7807e25b2fd5cc84ea436e8f17b593c7`, published at `3f820f0b` as `INDEPENDENT-RE-REVIEW-2.md`.
- **Role:** the single implementation builder. Build and verify only: no merge, rebase or force-push.
- **Branch:** `feat/multi-2d-crown-ui-overhaul-20261130-v1`. **Base:** `96609dfaf11044512635c050da33dbb944ffe7da`.
- **Worktree:** `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-CrownUI-20261130`.
- **Scope:** only R1 (orphan rank button) and R3 (clipped status pills at zoom). No change to the R2 overlay layout, the F1 camera
  path, F3 crowns, F4 fixtures, F6 icons and status outside the boundary rule, F7 geometry, the engine bounds or the four shared drivers.

## Commits (on top of `7ad83d2a`)

| Commit | Summary |
|---|---|
| fix commit (see `git log`) | Boundary rule for map callouts, and the crown-ui R1/R3 boundary checks |
| (this commit) | This handoff |

- **Changed paths:** `src/Ui/multi/map/renderer-svg.js`, `tests/crown-ui/drive-crown-ui.mjs` and this file. All paths are under
  `Tools/MultiRackSitkaP1Lab/`, except this file.
- **Not changed:** `multi.css`, `multi.html`, `Assets/`, `Packages/`, `ProjectSettings/`, `src/Ui/wwwroot/` (tree
  `dabdbd7f…2548378`), `fixtures/`, `src/Core/` (including `Phase1/`), `build/2d-gate/` (frozen anchors), `Docs/Project/`,
  `Tools/MultiRackSitkaLab/` and the four shared drivers. No new .js file, route, package or CSP change.
- **P0:** pin unchanged. `.p0ref/SitkaLab.Core.dll` SHA-256 is `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

## The boundary rule (one rule for both findings)

`layoutCallouts` in `renderer-svg.js` places a map callout (rank button or status pill) only while its own crown can be
identified in the painted map viewport. The crown counts as identifiable only when both of these points are inside the
viewport, with a 2 px margin:

- its **crown centre**;
- the **leader's start on the crown edge**, when the callout needs a leader.

The callout itself must also lie wholly inside the viewport. The viewport is a rectangle, so the whole leader is then visible.
If no such spot exists, the callout is **suppressed from the map**; it is not drawn partly or left unattached. Neither the
rank buttons nor the pills relax the viewport constraint any more. That relaxation, for a crown centre outside the viewport,
was the cause of both findings.

- **Counts:** the callout group records the suppressed counts in `data-ranks-off-map` and `data-pills-off-map`. The tests read
  these attributes.
- **R1:** a suppressed rank has no button in `#rank-layer`, so neither a pointer nor Tab can reach it. The inspector's
  "Competitors for Fell" rows are unchanged and still list and toggle all five trees. Panning the crown back into view brings
  its button back.
- **R3:** a suppressed pill leaves its crown's status ring and badge in place. The Work Plan and receipt keep the full
  `COMPLETED · HISTORY LOG` text.
- **Crowns:** not moved or scaled. F7 geometry is re-checked in the same run.
- **No-layout path:** in the DOM stand-in used by `ui-smoke-multiarea.sh`, where the viewport size is not finite, the earlier
  behaviour is kept. That suite still passes 377/377.

## Findings and evidence

| Finding | Disposition | Evidence (final full run, real Edge over CDP) |
|---|---|---|
| **R1** Orphan rank button at zoom | **FIXED** | **Reviewer's repro** at 1280×720 (MA-A-001 Reference, legend closed, Zoom In ×3 = 1.52×): the MA-A-016 crown centre is at (164.8, 615.9), left of the map edge at x=195. MA-A-016 now has **no map button**. A real click at the old orphan position (210.8, 596.0) **reaches no rank button and leaves the Fell draft unchanged**. At that camera all five competitor crowns are outside the map, so all five buttons are suppressed. **Camera walk**, both sizes: Fit, Zoom In ×1/×2/×3, then 7 pan states at 1.52×, giving **11 states per size**. In every state, every rendered button's crown centre and leader start are inside the painted map. Each leader starts on its own crown edge (≤ 1.5 px), ends on its button (≤ 1.5 px), and the button wins its own centre hit-test. There are **0 orphans and 0 duplicate ids**, and the renderer's suppressed count matches the off-map crowns. Over the 11 states, 32 buttons were suppressed per size. **Toggles:** at 1.32× (3 rendered, 2 off-map) and at 1.52× after Pan West (5 rendered), a real pointer click and keyboard Enter on each rendered button toggle exactly its own tree, and a second press restores the draft. Tab from the first rank button walks only the rendered buttons, never an off-map crown. **Fit:** the existing R1 checks at Fit are unchanged and still pass in both sizes: 5 buttons, 0 overlapping pairs, 5/5 hits and 5/5 real click toggles. |
| **R3** Clipped Completed pills at 1.15× and Pan East | **FIXED** | **Setup:** four real Fell orders (MA-A-001, MA-A-015, MA-A-016, MA-A-002) taken through Approve and Execute with the page's own controls. **Matrix:** Completed state at both sizes, legend closed and open, at 5 cameras each: Fit; Zoom In ×1 (1.15×); 1.15× after Pan East; Zoom In ×3 (1.52×); and 1.52× after Pan West. That is **20 states**. Pan East ×2 and Pan South are disabled after the first Pan East at 1.15×, so they add no states. **Every state:** **0 pills clipped by the map edge, 0 partial or wrong words, 0 directed pill-to-text intersections**, and 0 pills under the dock, mini-map, legend, status line, rank buttons, rack labels, selection tag or axis labels. Every rendered pill touches its crown or has a leader from a crown-edge anchor inside the map. **Suppressed per size:** at Fit, 1.15× and 1.52× after Pan West, all 4 pills are fully drawn. After Pan East and at 1.52× before panning, the cluster's crowns are left of the viewport, so all 4 pills are suppressed in both legend states. That is 16 suppressed placements per size. At the reviewer's 1.15× + Pan East state, the 13–42 px word fragments and the 8 intersections are gone. The existing R3 Fit checks for Pending, Approved and Completed are unchanged and still pass. |

## Verification (every command actually run, final code)

Environment: WSL Ubuntu, `~/.dotnet/dotnet` 8.0.134, WSL node v26.14.0 for `--check` and the module graph, Windows Node 26
with Microsoft Edge 158 over CDP for the browser runs. `TMPDIR=/tmp` and all evidence are outside the repository.

| ID | Command (from `Tools/MultiRackSitkaP1Lab`) | Result |
|---|---|---|
| V1 | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj` | **PASS: 0 warnings, 0 errors** |
| V1b | `node --check` on the two changed files; `node build/2d-gate/module-graph.mjs` | **PASS:** 0 syntax errors; 17 modules, acyclic, all reachable |
| V2 | `TMPDIR=/tmp bash tests/crown-ui/run-crown-ui-edge.sh <ev>` (main run, server restart, Load run) | **PASS: 213 passed, 0 failed, 213 s.** That is the previous 160 checks plus 53 new boundary checks (33 R1, 20 R3). |
| V2r | `CROWNUI_RUN=repair2 TMPDIR=/tmp bash tests/crown-ui/run-crown-ui-edge.sh <ev>` | **PASS: 114 passed, 0 failed, 128 s** (previously 61) |
| V2s | `TMPDIR=/tmp bash tests/ui-smoke-multiarea.sh` (DOM stand-in, no-layout path) | **PASS: 377 passed, 0 failed** |
| V4 | `git diff --check`; protected-path diff against the base; byte checks; P0 SHA-256 | **PASS:** no whitespace errors. Empty diff for every forbidden or denied prefix and `build/2d-gate`. `wwwroot` tree is `dabdbd7f…`. `multi.css` and `multi.html` are untouched, with no BOM, CR or trailing newline. P0 is `9a99f781…34b3`. The worktree was clean after the commits. |

**Evidence root:** `/home/jer/.ccf-orch/evidence/ccf-crownui-boundary-20261201/`

- **Logs:** `full/run.log` (V2), `repair2/run.log` (V2r) and `ui-smoke-multiarea.out` (V2s).
- **R1 screenshots:** in `full/`.
  - `crownui-main-boundary-rank-zoom152-MA-A-001-1280x720.png` and `…-1920x1080.png`: the repro camera, with no orphan buttons.
  - `crownui-main-boundary-rank-zoom2-edge-MA-A-001-*.png`: 1.32×, 3 rendered and 2 suppressed.
  - `crownui-main-boundary-rank-pan-MA-A-001-*.png`: 1.52× after Pan West, all 5 rendered.
- **R3 screenshots:** `crownui-main-boundary-pills-zoom115-{legend-closed,legend-open}-{1280x720,1920x1080}.png` and
  `crownui-main-boundary-pills-zoom115-east-*.png`.

## Residuals

- **All callouts can vanish at a zoomed camera (deliberate UX trade-off).** At 1.52×, MA-A-001's cluster sits on the west
  edge of Rack 1, so with the default zoom centre all five rank buttons and all four pills are suppressed. The player can pan
  west to see them, or use the inspector's competitor rows, which still toggle the Fell draft. The status ring and badge stay
  on every visible crown. A future option is an edge indicator that points to off-map competitors, which was not built here.
- **Mixed pill suppression is not directly observed.** For this cluster, every pill state had either all 4 pills drawn or all 4
  suppressed. The rule is applied per pill, and the rank checks do observe mixed suppression (3 drawn and 2 suppressed at
  1.32×).
- **Larger-cluster crowded fallback, unchanged and separate.** With many orders or ranks in a small area, the existing
  `data-placement="crowded"` fallback can still let callout backgrounds overlap. A crowded callout now also obeys the boundary
  rule, so it is never clipped by the map edge or left without a visible crown. Many completed orders in view remain
  **NOT TESTED**.
- **Other open items, unchanged:**
  - F1 presented-frame latency remains PARTIAL.
  - F5 shared-driver integration still has to be qualified on a combined SHA. `tests/s0c-parity/drive-parity.mjs` expects 5
    rank buttons at its own camera, and was **not run** here.
  - Two owner decisions remain open: live 1-rack and 10-rack creation, and the Plant/Prune rim colours.
  - Unity is **NOT TESTED**.
