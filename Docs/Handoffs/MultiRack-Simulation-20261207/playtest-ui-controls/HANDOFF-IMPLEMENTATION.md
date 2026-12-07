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

## 10. Review repair (after independent review NEEDS CHANGES)

Review verdict: `REVIEW-VERDICT.md` on `review/multi-2d-playtest-ui-controls-v1` (candidate `8f9d4afb`). This section supersedes the §8 note that `api.js` still printed lock-alert codes and the §6/§9 description of a Learn→History "Show me how" redirect.

- **Repair commit:** `254bff196d3baad59c3866d0d45d2f9d196f9d06` (code), on top of `8f9d4afba5790dd8b4770d2b9e4bbeb890225511`. This handoff update is the following docs-only commit; resolve the feature head with `git rev-parse origin/feat/multi-2d-playtest-ui-controls-v1`.
- **Owner-authorised fence extension (this repair only):** `src/Ui/multi/api.js`, `src/Ui/multi/map/renderer-svg.js`, `src/Ui/multi/tutorial/lessons/01-reading-releasing.js` (step `compare1` only). This also settles the reviewer's fence query about `map/renderer-svg.js`. Nothing under `src/Core/**`, `map/view25d/**`, other tutorial files, `encyclopedia/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**` or `.p0ref` was touched.

### Files changed by the repair commit (paths under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`)

`api.js`, `main.js`, `store.js`, `multi.css`, `modes/interactive.js`, `panels/fell-draft.js`, `panels/work-plan.js`, `panels/inspector.js`, `panels/time-history.js`, `dialogs/saves.js`, `dialogs/woodland.js`, `map/renderer-svg.js`, `tutorial/lessons/01-reading-releasing.js` (13 files, +62 / −67).

### Blocker results

1. **Raw codes reaching players — FIXED (in the allowed files).**
   - `api.js`: `showRefusal` renders the plain engine message plus `recoveryFor(code)`; `showGuardRefusal` renders the plain message plus `(HTTP status)`; `showBudgetExceeded` states the condition in plain English. No `<code>` element remains, so `plainTextOfParts` can no longer read a code into the `#announce` live region. Codes are kept only as `data-refusal-code` attributes. The `run()` lock line is now `Refused: <what>. Nothing changed.`; `mutationBudgetDetail` no longer names `MultiViewPayloadBudgetExceeded`.
   - `main.js` (Map selection) and `modes/interactive.js` (Inspect cell) lock paths: code removed. `modes/interactive.js` Plant/Spot result lines: code moved to `data-refusal-code`.
   - `panels/fell-draft.js` Add result details: refused and server-refused lines are plain text with the code in `data-refusal-code`; the budget detail no longer names the code.
   - Same treatment for the other user-visible interpolations the grep found in the allowed files: `panels/work-plan.js` (prune quote, projection "Not current"), `panels/inspector.js` (growth record, site moisture, native broadleaf), `panels/time-history.js` (Skip-to-review lock alert, charts, history index/year, ledger, structure), `dialogs/saves.js` (list/save/load/backup statuses; slot status code → `data-refusal-code` on the cell), `dialogs/woodland.js` (preview refusal title, options, refused status).
   - Dead CSS rule `#alert p > code:first-child { display: none; }` removed.
2. **Sub-15 % shown as 15.0 — FIXED.** `percentOneDecimalDown` replaced by `percentForThreshold` (`panels/work-plan.js`): one decimal, cut down with the same tiny float allowance, then a guard — if the exact value is below `THINNING_THRESHOLD_PERCENT` (15) but the shown value would be ≥ 15, it shows `14.9`. The guard compares the exact value, so no epsilon can cross the threshold.
3. **Step 11 pointing at Learn — FIXED.** `main.js` `NEXT_ACTION_BY_STEP.compare1` → `viaPane('history', byId('learn-then-now'))`. Lesson `compare1`: `showMe.pane` `'learn'` → `'history'`; the `how` sentence now reads "…then open History (More → Results) and read the Then vs. Now panel under Growth & Response, which sets…". Nothing else in the lesson changed. Because the lesson now asks for History directly, the capture-phase Learn→History redirect in `main.js`, its `showPane` consumer in `panels/work-plan.js` and `state.paneRedirect` in `store.js` could never fire and were removed.

**Non-blocking drag defect — FIXED.** `map/renderer-svg.js` pointer end handler: on `pointerup`, if the press moved and an animation frame is pending, it cancels the frame and calls `applyDragPan()` synchronously before clearing `panPress`. Click suppression is unchanged. (`pointercancel` still drops a pending move by design.)

### Gate output (run on the repaired tree, before the commit)

- `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` → `Build succeeded. 0 Warning(s) 0 Error(s)`. `.p0ref/SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after (not rebuilt).
- `node build/2d-gate/module-graph.mjs` → `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag`.
- `node --test tests/theme/theme.test.mjs` via `Z:` → `PASS 27 checks`, `pass 1 / fail 0`.
- `multi.html` → `script tags: 1  style=: 0  on*=: 0`. `git diff --check` clean. `node --check` passes on every changed JS file.
- Formatter, evaluated from the source function body and the `store.js` `basalAreaReduction` body: `14.7 → 14.7`, `14.699999999999998 → 14.7`, `14.96 → 14.9`, `14.99999995 → 14.9`, `15 → 15.0`, `15.04 → 15.0`; `reduce(100, 85.00000005) = 14.999999950000003 → 14.9`; `reduce(100, 85.3) = 14.700000000000003 → 14.7`; `reduce(100, 85) = 15 → 15.0`.
- Code grep over `api.js main.js store.js modes/ panels/ dialogs/ map/renderer-svg.js` for `.code` / `…Code`, excluding `data-refusal-code`, `case` labels and `=== 'Code'` comparisons, leaves three lines, all non-display: `api.js` `recoveryFor(refusal.code)` (input to plain text), `panels/work-plan.js` `state.planProjectionError = …code` (internal marker; the UI shows plain text whenever it is set), `dialogs/woodland-inspection.js` `r.code` (a microhabitat record code in the inspection table — ecological data, not an error code).

### Still not verified / remaining

- **`commands.js` Habitat Tree Fell paths still print codes** in player text (e.g. `'The engine did not add the Fell (' + fellCode + ')'`, `'…designation was refused (' + markCode + ')…'`, `'The woodland changed before the Fell was added (' + fellCode + ')'`). `commands.js` is outside both the original fence and this repair's extension, so it was not edited. It needs a separately authorised change.
- No browser/rendered run: alert text and screen-reader announcement, Add/Plant/Spot result text, Step 11 highlight and Show me landing in History at Growth & Response, quick-drag pan, and the Work Plan percentage were checked by source and the numeric harness only. No screenshot matrix, Edge suite, `selftest.sh`, Core.Tests or Unity; protected listeners untouched.
- Older browser suites that read `#learn-then-now` under Learn (e.g. `tests/floating-tutorial-ux/drive-floating-tutorial.mjs` "step compare1 on Learn") may need updating by their owners; not run.
- The R2 owner decision on 2.5D mouse bindings (left-drag rotate / right-drag pan) and the compass-pad wording in 2.5D, raised by the reviewer, are unchanged and still open.
- `routing-ledger.jsonl` in this folder had uncommitted orchestrator entries when the repair started; they were left unstaged for the orchestrator.

## 11. Final minimal repair — `commands.js` raw codes

Owner-authorised scope: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js` only (plus this handoff). This closes the first "Still not verified / remaining" bullet of §10.

- **Code commit:** `dceda7974531a8f80743f4be8141cb7d5dc6f930`, on top of `fe67fde6f5c81d3a52f225f07730ea76ac994ba9` (1 file, +9 / −9). This handoff update is the following docs-only commit; resolve the feature head with `git rev-parse origin/feat/multi-2d-playtest-ui-controls-v1`.
- Behaviour is unchanged; only message text changed. Internal comparisons and state (`fellCode === 'PlayerSessionMismatch'`, `CHANGED_ELSEWHERE_CODES.has(fellCode)`, `habitatFellOutcome.fellCode` / `markCode`, `result.refused.code`, `result.guard.code`) are unchanged.

| Site | Before | After |
|---|---|---|
| Queue announcement (Add/Plant queue) | `Refused <kind> (<code>).` + queued text | `The engine refused the <kind> order.` + queued text |
| Spot Clear announcement | `Refused SpotClear (<code>). Nothing changed.` | `The engine refused the Spot Clear order. Nothing changed.` |
| Habitat Fell, woodland changed (alert) | `The woodland changed before the Fell was added (<fellCode>): another woodland…` | `The woodland changed before the Fell was added: another woodland…`; paragraph carries `data-refusal-code=<fellCode>` |
| Habitat Fell, state unreadable (lock text) | `The engine did not add the Fell of <tree> (<fellCode>). The page could not confirm…` | `The engine did not add the Fell of <tree>. The page could not confirm…` (lock text goes through `api.js` `lockCommands`, so no attribute was added there) |
| Habitat restore `notAdded` sentence | `The engine did not add the Fell (<fellCode>)` | `The engine did not add the Fell` |
| Habitat restore refused (`didNotApply`) | `…designation was refused (<markCode>), so the restore did not apply.` | `…designation was refused, so the restore did not apply.`; the alert paragraph carries `data-refusal-code=<markCode>` |
| Re-read refused while locked | `The re-read was refused (<error.code>). Try again.` | `The re-read was refused. Try again.` |

The last two rows were found by the extra grep, beyond the four sites named in the task.

### Gate output (run on the repaired tree, before the commit)

- `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` → `0 Warning(s) 0 Error(s)`. `.p0ref/SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after (not rebuilt).
- `node build/2d-gate/module-graph.mjs` (Windows node via `Z:`) → `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag`.
- `node --test tests/theme/theme.test.mjs` via `Z:` → `PASS 27 checks`, `pass 1 / fail 0`.
- `multi.html` → `script tags: 1  style=: 0  on*=: 0`.
- Grep of `commands.js` for a code token concatenated into a string (`+ …code +` / `(' + …code`) → none. Remaining `refusal.code` / `error.code` / `refused.code` / `guard.code` lines (113, 123, 554, 640) only build internal result/outcome fields.

### Still not verified

- No browser/rendered run of the changed alerts and announcements; checked by source and grep only. No screenshot matrix, Edge suite, `selftest.sh`, Core.Tests or Unity; protected ports untouched.
- `showRefusal` (in `api.js`, already fixed in §10) still provides the plain engine message and recovery advice alongside these announcements; not re-checked in a browser.
- The other §10 remaining items (older browser suites for `compare1`, the R2 2.5D mouse-binding decision) are unchanged.
- `routing-ledger.jsonl` still has uncommitted orchestrator entries; left unstaged.

## 12. Final one-line text fix — batch-prune exclusion fallback

Scope: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js` only (plus this handoff). Closes the R2 re-review finding that the batch-prune summary fallback printed a raw reason code (e.g. `Left out: 1 PruneIntervalTooShort.`).

- **Code commit:** `57f78ea9a7de4a7968d783f203a3ae3a2225d586`, on top of `33a82d9e08592741e212eb2b21b496999dae0491` (1 file, +9 / −1). This handoff update is the following docs-only commit; resolve the feature head with `git rev-parse origin/feat/multi-2d-playtest-ui-controls-v1`.
- `BATCH_EXCLUSION_WORDS` gains `PruneIntervalTooShort: () => 'pruned too recently'`.
- New helper `batchExclusionWords(code, d)` returns the mapped words via `Object.hasOwn`, otherwise `'another reason'`, so an unknown or future code (including prototype names such as `toString`) never reaches visible text.
- The summary expression is now:
  `'Left out: ' + d.excludedByReason.map((r) => r.count + ' ' + batchExclusionWords(r.reasonCode, d)).join(' · ') + '.'`
- The raw codes are kept only in `data-excluded-codes` (space-separated) on `#batch-prune-excluded`; the attribute is removed when no quote is shown.
- No behaviour or eligibility change: `q.blockedCode` comparisons, the button disabled rule and the quote request are untouched.

### Grep for other raw codes in visible text (allowed panels)

- `work-plan.js`: `state.planProjectionError` stores a code but the only display (line ~302) prints the fixed `Not current: the projection could not be read`; `refusal.code` at line ~253 is a comparison only. No other concatenation.
- `fell-draft.js`: `result.refused.code` / `result.guard.code` appear only in `data-refusal-code`; visible text uses the engine message.
- `time-history.js`: `stopReason` goes through `reviewStopText` (store.js), which already falls back to `The advance stopped.`; `PROV_CODES` falls back to `Source unavailable`.
- `inspector.js`: codes only build refusal objects; none concatenated into text.

### Gate output (run on the repaired tree, before the commit)

- `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` → `0 Warning(s) 0 Error(s)`. `.p0ref/SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after (not rebuilt).
- `node build/2d-gate/module-graph.mjs` (Windows node via `Z:`) → `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag`.
- `node --test tests/theme/theme.test.mjs` via `Z:` → `PASS 27 checks`, `pass 1 / fail 0`.
- `src/Ui/multi/multi.html` → `script tags: 1  style=: 0  on*=: 0`. `node --check` on `work-plan.js` passes; `git diff --check` clean.
- Unknown-code probe (a Node copy of the helper and the summary expression, not the loaded module) with `PruneIntervalTooShort`, `SomeFutureCode`, `toString` → `Left out: 1 pruned too recently · 2 another reason · 1 another reason.`

### Still not verified

- No browser/rendered run of the batch-prune panel; the probe replicates the helper rather than importing `work-plan.js` (which needs the DOM/store). No screenshot matrix, Edge suite, `selftest.sh`, Core.Tests or Unity.
- 'pruned too recently' is generic across species; the engine's own messages say five years (Sitka) or three years (broadleaf) between lifts. The minimum interval is not shown in this summary.
- Earlier remaining items (§10/§11) are unchanged. `routing-ledger.jsonl` still has uncommitted orchestrator entries; left unstaged.

## 13. Base correction 2026-12-07

### Wrong-base finding
The candidate through `b4ec9113` was built on `132502461a7335a695f4e9de118347adb20bd85b`, the **parent** of the packet-required base `13d4d5d785333b215d87569abac34c6f8998b677` (origin/integration/2d-sim "post-Lane 1 combine"). It therefore lacked Lane 1's 2.5D strategy-camera work (`adapter.js`, `geometry.js`). The R1–R3 review approvals were scoped to the wrong base and do not carry over to the corrected branch; a fresh review against `13d4d5d7` is required.

### Merge
- Command: `git merge --no-ff 13d4d5d785333b215d87569abac34c6f8998b677 -m "merge(multi-2d): bring lane onto packet base 13d4d5d7 (Lane 1 combine)"`
- Merge commit: `281b48a4` (parents `b4ec9113`, `13d4d5d7`). Clean `ort` merge, **no conflicts**, nothing resolved by hand.
- `git merge-base --is-ancestor 13d4d5d7… HEAD` → exit 0 (base is an ancestor).
- Current origin/integration/2d-sim (Lane 3) was **not** merged. No rebase, no amend, no force-push.
- Incoming base content (not authored by this lane, not edited): `src/Ui/multi/map/view25d/adapter.js`, `src/Ui/multi/map/view25d/geometry.js`, `tests/view25d-slice/*` (camera-controls, light-overlay, tree-readiness-no-flash and runner tweaks), `tests/view25d-management-graphics/test-mg-units.mjs`, `Docs/Handoffs/…/playtest-25d-nav-regen/{BUILDER,REPAIR}-RESULT.md`.

### Help-text change (commit `569bd106`, `src/Ui/multi/store.js` `SHORTCUTS` only)
```diff
-  // 2D renderer's left-drag pan and the 2.5D stand view's own mouse controls (left-drag turns it, right-drag pans it).
+  // 2D renderer's left-drag pan and the 2.5D stand view's own mouse controls (left-drag pans it, right-drag orbits it, the
+  // wheel zooms; WASD / arrows glide it camera-relative while the 2.5D view owns the keys).
-    ['Left-drag', 'Pan the 2D map once you have zoomed in. In the 2.5D stand view, left-drag turns (rotates) the view.'],
-    ['Right-drag', 'Pan the 2.5D stand view. (A right-click without dragging marks the selected tree as a Crop Tree.)'],
-    ['W A S D / Arrows', 'Pan with the on-screen pad: up, left, down, right. On the 2D map that is west, south, east, north.'],
-    ['N / E', 'Pan north / east (the N and E pad buttons).'],
+    ['Left-drag', 'Pan the 2D map once you have zoomed in. In the 2.5D stand view, left-drag pans across the ground.'],
+    ['Right-drag', 'Rotate (orbit) the 2.5D stand view. (A right-click without dragging still marks the selected tree as a Crop Tree.)'],
+    ['Mouse wheel', 'Zoom the 2.5D stand view in or out.'],
+    ['W A S D / Arrows', 'Pan. On the 2D map they press the on-screen pad (up, left, down, right = west, south, east, north). In the 2.5D stand view they glide the camera forward, left, back and right.'],
+    ['N / E', 'Pan north / east (the N and E pad buttons; the N S E W pad also pans the 2.5D stand view).'],
-    ['Middle-click', 'In the 2.5D stand view, middle-click the selected Crop Tree to add the ticked competitors as well.'],
```
The `1 – 5` and `Spacebar` rows were already accurate and are unchanged. **Deviation (small, same helper):** the `Middle-click` row was removed because base `13d4d5d7` removed the 2.5D middle-button quick mark (`QUICK_MARK_ACTIONS = { 2: 'crop' }`; button 1 does nothing on the canvas), so the row had become false. A `Mouse wheel` row was added because wheel zoom is part of the owner-requested reference. No new inline style, no new script tag. Stale *code comments* that still mention middle-click remain in `main.js` (~L2019, ~L2475) and are not user-visible; left untouched to keep the diff minimal.

### 2.5D double-pan check (inspection only)
- `adapter.js` registers `window.addEventListener('keydown', onKeyDown, true)` (capture). Its `CAMERA_PAN_KEYS` are `w a s d` + the four arrows (not `n`/`e`). When `cameraKeyAllowed` passes it calls `preventDefault()` **and** `stopPropagation()`, so the event never reaches `main.js`'s listener on `document.documentElement`; `main.js` `onKeyDown` also returns early on `event.defaultPrevented` before `PAN_KEYS`. → One action per key press; no double pan.
- When the 2.5D view does not own the keys (canvas not focused/hovered, modal, typing), the adapter leaves the event untouched and `main.js` presses the pad button once — a single discrete pan, by design.
- `N` / `E` keys are never taken by the adapter; they go through `main.js` → pad button → `mapRenderer.setCamera({ kind: MAP_CAMERA_COMMANDS.PAN, east, south })`. The base adapter still handles `MAP_CAMERA_COMMANDS.PAN` (adapter.js ~L987: moves target and camera by `east`/`south` × step, then `clampControlsTarget()`). `main.js` pad wiring L3005–3008 unchanged.
- No code correction was needed; `main.js`, `adapter.js` and `geometry.js` unchanged by this repair.

### Gates (run in the worktree on the merged tree + help-text change, from `Tools/MultiRackSitkaP1Lab`)
| Gate | Command | Result |
|---|---|---|
| a | `/home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Build succeeded, 0 Warning(s), 0 Error(s) |
| b | `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag` |
| c | `node --test tests/theme/theme.test.mjs` | `PASS 27 checks`; tests 1, pass 1, fail 0 |
| d | static `src/Ui/multi/multi.html` CSP grep | 1 `<script` tag, 0 ` style=` attributes, 0 ` on*=` handlers |

`.p0ref/SitkaLab.Core.dll` SHA-256 before and after the build: `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged).

Not run (per packet): browser matrices, Edge/CDP, `selftest.sh`, Core.Tests, Unity.

### Residual risks / not verified
- No browser, rendered or owner verification of the merged tree: the interaction of this lane's 2D left-drag pan, Space/1–5 keys and pad with Lane 1's new 2.5D camera is verified by code inspection only.
- `tests/view25d-management-graphics/drive-selection.mjs` and `real-input-xdotool.mjs` (not this lane's files) still describe the removed middle-click quick mark and right-drag-pans; they are expected to disagree with the base's adapter until Lane 1 / a test owner updates them.
- The R1–R3 approvals are void for this branch; an independent re-review against base `13d4d5d7` is still required before integration.

## 14. R4 copy repair 2026-12-07

Independent R4 review (`REVIEW-VERDICT-R4.md` on `review/multi-2d-playtest-ui-controls-v1-r4`) returned NEEDS CHANGES with one blocker: four rows of the `?` shortcut card claimed more than the corrected base `13d4d5d7` does. This repair changes only the copy of those four rows and the comment above the list, in `src/Ui/multi/store.js` `SHORTCUTS`. No behaviour changed; `main.js`, `adapter.js` and every other source file are untouched. The row checks were made against `main.js` `onKeyDown` (1–5 branch, `activeCropCompetitors`), `isShortcutsKey` (rejects `?` while any `dialog[open]`), the adapter's `cameraKeyAllowed` capture handler, and `multi.html` `#shortcuts-close`.

| Row | Before (inaccurate) | After |
|---|---|---|
| W A S D / Arrows | Claimed the 2.5D view always glides the camera. | Each press steps the on-screen pad once along the fixed map directions; the 2.5D camera-relative glide happens only while the 2.5D view has the keys (clicked or under the pointer, no dialog, not typing). |
| Right-drag | "A right-click without dragging still marks the selected tree as a Crop Tree." | A stationary right-click *toggles* the Crop Tree mark: it marks an unmarked tree and unmarks a Crop Tree. |
| 1 – 5 | "With a Crop Tree selected: tick or untick competitor 1–5. Otherwise: switch lens." | The competitor action applies only when the selected Crop Tree's competitor list shows competitors (a number past the last one does nothing). With no Crop Tree selected, or an empty or not-yet-loaded list, the keys switch lens. |
| ? | "Open or close this keyboard shortcuts guide" | "Open this keyboard shortcuts guide. Press Esc or choose Close to dismiss it." (`?` is rejected while the guide's own dialog is open.) |

### Gates (from `Tools/MultiRackSitkaP1Lab`, on the repaired tree)
| Gate | Command | Result |
|---|---|---|
| a | `/home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Build succeeded, 0 Warning(s), 0 Error(s) |
| b | `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag` |
| c | `node --test tests/theme/theme.test.mjs` (Windows Node on `Z:`) | `PASS 27 checks`; tests 1, pass 1, fail 0 |
| d | static `src/Ui/multi/multi.html` CSP grep | 1 `<script` tag, 0 ` style=` attributes, 0 ` on*=` handlers |

`.p0ref/SitkaLab.Core.dll` SHA-256 before and after the build: `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged).

Not run (per packet): browser matrices, Edge/CDP, `selftest.sh`, Core.Tests, Unity. The new copy is checked by code inspection only; nobody has read it in the rendered `?` card.

R5 copy repair: the `?` card W A S D / Arrows row now says a press steps the matching enabled pad button only when the page handles the key; in 2.5D, while the view has the keys, they glide the camera instead; arrow keys inside the right-hand panel, menus and other arrow-key controls stay with that control. No other row or file changed; gates a-d re-run PASS, `.p0ref` hash unchanged.

R6 copy repair: removed the final clause about arrow keys staying with the right-hand panel, menus and other arrow-key controls from the `?` card W A S D / Arrows row (2.5D canvas capture can take arrows from a focused More-menu item); no widget claim remains. No other row or file changed; gates a-d re-run PASS, `.p0ref` hash unchanged.
