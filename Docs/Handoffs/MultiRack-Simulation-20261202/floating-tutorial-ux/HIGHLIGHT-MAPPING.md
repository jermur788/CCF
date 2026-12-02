# Next-action highlight mapping — how it is derived and how it stays correct

Lane B, MULTI-2D Floating Tutorial UX. Code: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js`, section
"Floating tutorial R2" (`NEXT_ACTION_BY_STEP`, `refreshNextAction()`).

## Observation only

- The active step is read from the card that `tutorial/runner.js` has already rendered:
  `#tutorial-dock[data-tutorial-active="true"]` and `#learn-step [data-tutorial-step]`. Nothing under `tutorial/**` is
  imported for this, called, or edited. The highlight never adds classes to runner-rendered nodes.
- The lesson id is not exposed in the DOM, so the map is keyed by **step id only**.
- The resolver also reads ordinary page state that is already on screen: the selected tree and whether it is a Crop Tree
  (`store.js` getters), whether the Approve / Execute / Add controls are shown, which side pane is open, and whether the
  inspector is collapsed. It does no forestry or money arithmetic.
- It runs at the end of every `renderAll()` / blank-start render (inside `syncTutorialDock()`), after `showPane()`
  (`onPaneChange` listener in `panels/work-plan.js`), after the inspector collapses or expands, and after the Add-result
  box is dismissed. Exactly one element is highlighted at a time; every other `[data-next-action]` / `.next-action` is
  cleared on each run.

## Mapping (step id → control)

| Step id | Highlighted control |
|---|---|
| `observe` | `#stand-chip` (Avg DBH / Basal Area in the top bar) |
| `trees` | Trees lens button `[data-lens-btn="trees"]` |
| `crop` | `#crop-button` for an unmarked living tree; with no tree selected, the Tree panel's "No tree selected" prompt (`#inspector-empty`) |
| `competitors` | `#crop-button` if the inspected tree is not yet a Crop Tree, otherwise the competitor list `#competition-content` |
| `mark` | `#crop-button` while the tree is not a Crop Tree (R3 lock), otherwise `#add-button` |
| `wave1`, `wave2`, `wave3`, `crop-and-competitors` | Release wave: approved plan → Execute; on the Work Plan pane with orders pending → Approve; inspected tree not a Crop Tree → `#crop-button`; Crop Tree → `#add-button` (or the Add result's **Dismiss**, which brings the Add form back right after an Add); no tree → `#inspector-empty`; else pending orders → Work Plan |
| `execute1`, `review-approve`, `execute` | Work Plan tab → `#approve` → `#execute` (→ `#execute-confirm` if a render happens while the dialog is open) |
| `advance1`, `advance2`, `finalReview`, `advance-history` | `#skip-review` when it is actually on screen (it lives in the History drawer and is hidden by the lesson's simplification), otherwise `#advance` |
| `compare1` | Learn tab → `#learn-then-now` |
| `select-rack` | `#woodland-minimap` |
| `lenses-tools` | `#lens-bar` |

"Tab first": when the control lives in a side pane that is not open, the pane's tab (`[data-pane-button=…]`) carries
the highlight with `data-next-action="tab"`; when the inspector is collapsed, the collapse toggle does. Once the pane is
open, the control itself carries it with `data-next-action="action"`.

## If Lane A changes step ids

- An unknown step id resolves to **no highlight**. It fails safe: nothing wrong is pointed at, nothing throws.
- Renamed or added steps need one line each in `NEXT_ACTION_BY_STEP` (main.js). Reusing an existing resolver
  (`releaseWaveControl`, `planControl`, `advanceControl`, `viaPane(pane, control)`) is usually enough.
- Step ids are only unique within a lesson. If a future lesson reuses an id such as `mark` for a different action, the
  shared mapping applies to both. If that becomes a problem, the clean fix is for `tutorial/runner.js` to expose the lesson
  id on the card (for example `data-tutorial-lesson` on `.tutorial-step`); main.js can then key by `lessonId/stepId`. That
  is a Lane A change and was not made here.
- `tests/floating-tutorial-ux/drive-floating-tutorial.mjs` (G2) drives Tutorial 1 live through `observe`, `trees`,
  `crop`, `mark`, `wave1`, `execute1`, `advance1`, `compare1` and `wave2`, so a renamed id there shows up as a G2 failure.
  `advance2`, `wave3`, `finalReview` and the controls-lesson ids use the same resolvers but were not driven live.
