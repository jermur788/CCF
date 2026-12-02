# Plan — multi-2d-ui-redesign-v1

Status: APPROVED (Owner-approved via orchestration dispatch 2026-12-02; approval covers R1–R15 as dispatched. Not a signature.)

All paths are relative to `Tools/MultiRackSitkaP1Lab/` unless they start with `specs/` or `Docs/`.

## Files

| File | Change |
|---|---|
| `src/Ui/multi/multi.html` | Restructure `#pane-plan` into overlay sections (head + close, summary metrics, scrolling body, commitment bar) keeping every existing ID; add `#plan-backdrop`; History drawer gets an Overview/Year header strip; Option E `#ccf-standing-dead` (branches only) and new `#ccf-snag-stem` symbol replace the old snag art. |
| `src/Ui/multi/multi.css` | Overlay layout (fixed, centred, ≈82 vw, tutorial-card offset, dimmed backdrop), compact plan table, metrics, commitment bar; wider History drawer and chart styles; Then vs. Now bars; deadwood stem/stump/log styles. No trailing LF (gate rule). |
| `src/Ui/multi/panels/work-plan.js` | Compact rack tables, six-metric summary, projection display, commitment bar status, overlay open/close state in `showPane`. Quote panel kept. |
| `src/Ui/multi/panels/time-history.js` | Timeline fetch with stale discarding, overview charts, year breakdown bars, existing detail cards behind an expandable section. |
| `src/Ui/multi/main.js` | Overlay close/backdrop/Escape/focus wiring, projection refresh trigger, timeline invalidation, history chart click wiring, MapFrame stem dimensions for trees and logs. |
| `src/Ui/multi/store.js` | New presentation state fields (projection, timeline, history mode, plan opener) and their reset. |
| `src/Ui/multi/map/contract.js` | Document new read-only frame fields. |
| `src/Ui/multi/map/renderer-svg.js` | Remove `dressSnag`; physical stump / snag / fallen-stem geometry; legend samples. |
| `src/Ui/multi/tutorial/runner.js` | Graphical Then vs. Now and optional genuine competition capture. |
| `src/Ui/MultiApi.History.cs` | `ReadMultiPlanProjectionAsync`, `ReadMultiHistoryTimelineAsync` and DTOs (read-only). |
| `src/Ui/MultiRoutes.cs` | Register the two read-only POST routes and their member lists. |
| `specs/multi-2d-ui-redesign-v1/**` | This quartet. |
| `Docs/Handoffs/MultiRack-Simulation-20261202/ui-redesign/**` | Lane admission, implementation handoff. |
| `tests/ui-redesign/**` | Targeted Playwright browser driver + API probe. |

`api.js` is in the fence but is expected to need no change (the existing `jsonCall`/`currentFence` are reused).

## Design decisions

- **Overlay without remounting.** `#pane-plan` stays inside `#side`; when `#side[data-pane="plan"]` and the inspector is not
  collapsed, CSS turns it into a fixed overlay (`#side` has no transform, so `position: fixed` resolves to the viewport). The
  root stacking context lets the overlay (z 40) sit above map controls (z 5–9) while native `<dialog>`s stay in the top layer.
  Closing returns to the pane that was open before.
- **Tutorial card stays usable.** When a lesson card is active the `.ov-top-left` wrapper is raised above the backdrop with its
  non-card children hidden, and the overlay's left edge moves right of the card.
- **Server-side numbers only.** Basal-area projection and every timeline aggregate are computed in C#: area-weighted basal
  area `Σ(BAᵢ·haᵢ)/Σhaᵢ` and pooled quadratic mean `√(Σnᵢ·qmdᵢ²/Σnᵢ)` of recorded per-rack values (exact identities of the recorded
  quantities, no new forestry model); projection uses the existing pure helpers. JavaScript only formats and scales bars.
- **Consistency.** Both endpoints validate the caller's fence against the current view under `multiHost.SyncLock` and return a
  small refusal (no view) when stale; the page also re-checks session/source/plan revision before applying a result.
- **Deadwood geometry.** Display unit conversion `dbhCm / 100` is done in `main.js`; geometry (taper, stubs, lichen placement)
  is seeded per id in the renderer and drawn in world metres. Fallen length uses recorded pre-fall height as a disclosed proxy.
- **No new modules, hooks or asset routes**; `store.hooks` is untouched (sealed), so the S0c hook inventory is unchanged.

## Verification plan

Debug + Release builds; `node build/2d-gate/module-graph.mjs`; fence diff and frozen-anchor comparison against `19a35db0`;
`tests/ui-redesign/drive.mjs` (Playwright Chromium) on a disposable real server at 1920×1080 and 1280×720 with console/network
capture and screenshots under `/home/jer/.ccf-orch/tasks/CCF-2D-UI-REDESIGN-20261202/evidence/`.
Not run by instruction: `selftest.sh`, Unity, legacy smoke scripts, Core.Tests, Phase1.Save.Tests.
