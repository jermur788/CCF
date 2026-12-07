# Implementation Handoff — Playtest Fixes Lane 2 (Controls, Undo Fell, Work Plan, Growth & Response, Scenario 1 Planting)

Status: **IMPLEMENTED ON FEATURE BRANCH — NOT REVIEWED, NOT MERGED**
Date: 2026-12-07
Builder: Claude Opus 5.5 (single implementation writer; no sub-agents)
Packet: `TASK-PACKET-BUILDER.md` (this folder)

## 1. Identity

- Repository: `https://github.com/jermur788/CCF`
- Exact base SHA: `132502461a7335a695f4e9de118347adb20bd85b` (`origin/integration/2d-sim`)
- Feature branch: `feat/multi-2d-playtest-ui-controls-v1`
- Implementation commit: `68d3b46e271fdff500390c504177c1fb2203761d`
- Final feature head: the commit that adds this handoff (its SHA is reported in the builder's final message; it changes docs only).
- Review branch `review/multi-2d-playtest-ui-controls-v1`: **not created** (owned by the independent reviewer). No merge, no force-push, `origin/main` untouched.

## 2. Files changed (implementation commit vs base)

```
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js               | 161 +++++++++++++++++++--
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js   |  91 ++++++++++++
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/modes/interactive.js  |  10 +-
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css             |  28 +++-
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html            |  24 ++-
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/inspector.js   |   7 +-
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js   |  16 +-
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js              |  17 ++-
 8 files changed, 321 insertions(+), 33 deletions(-)
```

Plus this folder (packet + this handoff). No diff in `src/Core/**`, `map/view25d/**`, `tutorial/**`, `encyclopedia/**`, `api.js`, `commands.js`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `.p0ref`.

**Fence note (for the reviewer):** `map/renderer-svg.js` is not in the §2 path list, but packet R2 explicitly names it as an allowed path for 2D left-drag pan ("may need a small `map/renderer-svg.js` change (allowed path)"). The change is additive (new pointer handlers + one click-suppression line) and is the only file outside the §2 list.

## 3. Per-requirement result

| Req | Result | What changed |
|---|---|---|
| R1 pan pad | Implemented | `.ov-foot .nav-pad` is shown again. The zoom buttons stack into a column and the pad is a 3×3 compass cross inside the same pill (28 px cells ≥1600 px wide, 24 px below), so the pill is about as wide as before (≈136 px / ≈118 px) and still clears the centred lens bar; only its height grows (mini-map sits higher). Existing click wiring and `renderMapControls` disabled state unchanged. `aria-label`/`title` now follow the view mode: 2D keeps "Pan west (up)" etc. (rotated map), 2.5D says "Pan the 2.5D view west" (that view can be turned, so no screen side is claimed). |
| R2 controls | Implemented, with one owner decision needed (see §5) | 2D left-drag pan (zoomed in) in `renderer-svg.js`; the click ending a drag is not a pick. Keyboard pan in `main.js`. Spacebar queues ticked competitors via `onAdd()`. `1`–`5` unchanged (tick/untick, lens fallback). `?` card rewritten (`store.js` `SHORTCUTS`, dialog title/caption). |
| R3 undo Fell / conflict | Implemented | `#insp-remove-wrap` moved directly under the Fell-this-tree row (beside `#crop-button`/`#add-reference-wrap`), labelled **Remove from Fell Plan**, still calling `removePending(areaId, treeId)`. Crop on a `PendingFell` tree (Crop button and 2.5D right-click) is intercepted client-side: plain-English alert "This tree is already in your Fell Plan." + one-click **Remove Fell Mark & Set as Crop Tree** (`pending/remove`, then `crop/mark`, two ordinary engine commands through `run()`). If the remove succeeds but the Crop is refused, the refusal alert is titled "Set … as a Crop Tree (it has already been removed from the Fell Plan)". Raw refusal codes in the alert strip are hidden with CSS (`#alert p > code:first-child`). |
| R4 basal area | Implemented | `basalAreaChange()` prints `x.x % reduction` / `x.x % increase`, one decimal, **cut down** (floor), from the unchanged `basalAreaReduction()` — so 14.7 shows `14.7 % reduction` and 14.96 shows `14.9`, never `15.0`. The basal metric spans the whole metrics grid row and wraps (no ellipsis, tabular numerals). The `.plan-metric-value` base rule asserted by the theme test is untouched; overrides are scoped to `[data-metric="basal"]`. |
| R5 Growth & Response | Implemented | New `<section id="growth-response" class="panel growth-response" data-tour="history-growth-response">` in `#pane-history` with one `<h2>` "Growth & Response"; `#learn-then-now` moved into it (id preserved, runner still fills it). Learn keeps only the lessons menu. A short note shows until the runner fills the box. |
| R6 Scenario 1 planting | Implemented | `main.js` hoists the existing tutorial-starter predicate to `isScenarioOneStarter()` and sets `state.scenarioOneWoodland` in `renderStatus()` (runs before `renderPlantDrawer()` in `renderAll`). `renderPlantDrawer()` treats pine/birch/alder ecology as absent while the flag is on: those three options are hidden + disabled and a pine/birch/alder selection is forced back to Sessile oak; the note "Scenario 1 uses Sessile oak and European beech only." is shown. Scenario 2 (preset, `presetId !== null`) and custom woodlands are unchanged. |

## 4. Keyboard / Space safety details (R2)

- Space acts only when: a woodland view is open, a Crop Tree is selected in Select Tree mode, at least one of its top-five competitors is ticked in the draft, and not `state.busy` / `state.lock` / `state.batch` / `state.queueRunning`. The existing earlier guards also apply: no modifier keys, no open `<dialog>`, not typing (`input`/`textarea`/`select`/`contenteditable`), encyclopedia closed, no survey inspection, Starting Menu closed.
- Only when it acts does it `preventDefault()`; otherwise Space keeps its normal behaviour. `event.repeat` never queues again; repeats of a consumed press are also prevented (no scroll). The matching `keyup` is prevented too so a focused button cannot be activated by the release; the flag resets on `window` blur.
- Arrow keys are left to the focused widget inside the right-hand panel, pop-up cards, menus, tab rows, listboxes, radio groups, sliders, trees and grids.

## 5. W / shortcut decision (and one truthfulness deviation)

- **W now pans** (it presses the up pad button; on the 2D map that is west). The old `W` → Work Plan shortcut is removed from code and from the `?` card; the Work Plan stays one click away on its always-visible tab.
- W A S D and arrow keys press the pad button in that screen position (up, left, down, right). On the rotated 2D map that is W/↑ = west, A/← = south, S/↓ = east, D/→ = north. **N** and **E** press the North and East buttons. The letter **S** therefore means "down" (WASD), not "south"; compass-south is A/←. This is stated in the `?` card rather than claiming N-S-E-W letters all map to compass directions.
- **Deviation from the requested wording:** the packet asks the card to say "Right-drag — rotate the 2.5D stand view". In the shipped 2.5D view (OrbitControls defaults in `map/view25d/adapter.js`, which this lane may not edit) **left-drag rotates and right-drag pans**. Following the packet's truthfulness rule, the card says exactly that: "Left-drag — Pan the 2D map once you have zoomed in. In the 2.5D stand view, left-drag turns (rotates) the view." and "Right-drag — Pan the 2.5D stand view." **Follow-up for the view25d owner / owner decision:** if the owner wants left-drag pan + right-drag rotate in 2.5D, set `controls.mouseButtons = { LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE }` in `adapter.js` (checking it against the right-click Crop quick mark and the 10 px click allowance), then update the two `SHORTCUTS` rows.
- The previous "middle-click the Crop Tree to queue those you ticked" behaviour still exists (2.5D only) and keeps a row.

## 6. Tutorial Step 11 (`01-reading-releasing` / `compare1`) follow-up

- Implemented the recommended read-only compatibility: a capture-phase click listener in `main.js` sees the tutorial's `#tutorial-show-how` button; when `tutorialDiscoveryState()` reports lesson `01-reading-releasing`, step `compare1`, it sets a one-shot `state.paneRedirect = { from: 'learn', to: 'history' }` (cleared on the next task). `showPane()` honours it once, so "Show me how" opens History and the runner's `scrollIntoView` on `learn-then-now` lands on Growth & Response. A plain Learn click is unaffected.
- **Still for the tutorial lane (not editable here):** the step's `how` text still says "read the Then vs. Now panel in Learn (the Learn button at the top right)" and `showMe.pane` is still `'learn'`. Recommended edit: `showMe: { pane: 'history', focusId: 'learn-then-now' }` and text "read Growth & Response in History (More → Results)". Once that lands, the redirect in `main.js` becomes a harmless no-op and can be removed.

## 7. Verification — exact commands and observed output

1. Build (WSL, lab cwd `Tools/MultiRackSitkaP1Lab`):
   `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` → `Build succeeded. 0 Warning(s) 0 Error(s)` — **PASS**.
2. Module graph (Windows node, lab cwd via `Z:`):
   `node build/2d-gate/module-graph.mjs` → `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag` — **PASS**.
3. Theme tests (PowerShell): `cd Z:\home\jer\Development\CCF-HP-Worktrees\CCF-Multi-2D-PlaytestUIControls-20261207\Tools\MultiRackSitkaP1Lab; node --test tests/theme/theme.test.mjs` → `PASS 27 checks`, `pass 1 / fail 0` — **PASS**.
4. CSP self-check on `multi.html` (PowerShell regex count): `<script` tags = 1, `style=` attributes = 0, inline `on*="` handlers = 0, `data-tour="history-growth-response"` = 1, `id="learn-then-now"` = 1 — **PASS**.
5. Extra (not required): `node --check` on the six edited JS modules → all syntax ok. `multi.css` still ends without a trailing newline (2d-gate convention). Diff has no CR characters.

## 8. Not verified

- **No browser run of any kind** (per packet §4 item 5): pad visibility/clipping at 1280×720 and 1920×1080, pad clicks in 2D and 2.5D, 2D left-drag pan feel and click suppression, Space queueing / no-scroll / no button re-activation, arrow-key routing, the crop-conflict alert and its one-click fix ending in `Living + Crop`, basal-area wrapping, Growth & Response rendering with a captured snapshot, the `compare1` Show-me redirect, and the Scenario 1 / Scenario 2 / custom Plant lists. All are code-reviewed only.
- Not run (packet §4 item 5): screenshot matrices, Edge suites, `selftest.sh`, `Core.Tests`, Unity. Older browser/smoke suites that assert the `W` → Work Plan shortcut, the old `insp-remove` position/text, the `% reduction` format or `#learn-then-now` inside `#pane-learn` may need updating by their owners; I did not search or run them.
- `api.js` `showLockAlert` still prints the refusal code inside its sentence while a command lock is active (`api.js` is outside the fence); only the `<code>` element form is hidden.

## 9. Manual test steps (for the reviewer / owner)

1. Open a woodland, zoom in once (+). Pad buttons enable; click W/S/N/E in 2D and the camera moves that way (W up, N right, E down, S left). Switch to 2.5D; each pad button moves the view. At fit zoom in 2D the pad is disabled.
2. 2D zoomed in: left-drag the map → it pans; releasing does not select a tree. A short click still selects.
3. Press W/A/S/D and arrows (focus on the map) → pans as in step 1; W no longer opens the Work Plan.
4. Select a Crop Tree, press 1 and 3 → competitors 1 and 3 tick; press Space → both added to the Fell Plan, page does not scroll. With nothing ticked, Space does nothing special. In the reason note textarea, Space types a space.
5. Mark a tree "Fell this tree" → **Remove from Fell Plan** appears right under it; click → pending Fell removed. Mark it again, click Retain as Crop Tree → plain-English alert with **Remove Fell Mark & Set as Crop Tree**; click → tree becomes Living + Crop; no internal code shown.
6. Work Plan with a plan whose projection reduces basal area by 14.7 % → `… → … · 14.7 % reduction`, fully visible at 1280×720.
7. Chapter 1 after capturing Then: More → Results shows **Growth & Response** with the comparison; Learn shows lessons only. On step compare1, "Show me how" opens History.
8. Scenario 1 starter → Plant tool lists Sessile oak and European beech only, with the note. Scenario 2 / a custom Forest Maker woodland → all five as before.
