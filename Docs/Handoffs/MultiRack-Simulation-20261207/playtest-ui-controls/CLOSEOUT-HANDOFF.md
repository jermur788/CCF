# Closeout Handoff — Playtest Fixes Lane 2

**Status: IMPLEMENTED, REVIEWED (R3 APPROVED), PUSHED, NOT MERGED, NOT OWNER-PLAYTESTED.**

## Identity and lane

- Repository: `https://github.com/jermur788/CCF`
- Base: `origin/integration/2d-sim` at `132502461a7335a695f4e9de118347adb20bd85b`
- Feature branch: `feat/multi-2d-playtest-ui-controls-v1`
- Reviewed code head: **`edc57d922942c982fc692dfcbdccddd5c35a1c23`**
- Docs tip: this closeout commit (the reviewed code head is unchanged by it)
- Worktree used: `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-PlaytestUIControls-20261207`
- Protected `origin/main`: `bdeb6a324acaf4129c10fb0846faac8b64974360` — unchanged
- No merge, no force-push, no main/baseline change, no Unity/asset/Core work.

## Review history (independent, Codex GPT-6.2 Sol, fresh threads)

| Round | Branch | Head | Verdict |
|---|---|---|---|
| First review | `review/multi-2d-playtest-ui-controls-v1` | `abc05acd416f7cebcf3ada2c880569cadc74c85f` | NEEDS CHANGES |
| Repaired re-review | `review/multi-2d-playtest-ui-controls-v1-r2` | `efe18bce02f71e10d2be0d731ec5df965dd2f165` | NEEDS CHANGES |
| Delta review | `review/multi-2d-playtest-ui-controls-v1-r3` | `37224d536414575d9e29f5b5cfd9f4eef602c7db` | **APPROVED** |

The approved R3 verdict closes the final blocker: the batch-prune exclusion summary now renders plain English for known and unknown reasons; raw codes exist only in `data-excluded-codes`.

## What changed (reviewed code head vs base)

- `src/Ui/multi/main.js` — pan-pad labels, keyboard pan (WASD/arrows/N/E), safe Spacebar competitor queueing, Crop-on-PendingFell conflict interception with a one-click swap, Scenario 1 starter flag, Step 11 next-action target.
- `src/Ui/multi/map/renderer-svg.js` — additive 2D left-drag pan with click suppression and final-frame flush.
- `src/Ui/multi/modes/interactive.js` — Scenario 1 plant list restriction and lock-message cleanup.
- `src/Ui/multi/multi.html` — Remove from Fell Plan beside the tree actions, Growth & Response section in History, Scenario 1 note, controls-dialog headings.
- `src/Ui/multi/multi.css` — pan pad restored, basal metric wrapping, layout helpers.
- `src/Ui/multi/panels/work-plan.js` — 1-dp basal reduction with a hard sub-15 % guard; batch-prune plain-English fallback.
- `src/Ui/multi/panels/inspector.js` — Remove from Fell Plan label/aria and plain-English crop note.
- `src/Ui/multi/panels/fell-draft.js` — refusal/guard codes only in data attributes.
- `src/Ui/multi/panels/time-history.js`, `dialogs/saves.js`, `dialogs/woodland.js` — raw-code text removed.
- `src/Ui/multi/store.js` — truthful controls reference; Scenario 1/pane state.
- `src/Ui/multi/api.js` — refusal/guard/budget/lock alerts carry codes only in `data-refusal-code`; live region cannot announce a code.
- `src/Ui/multi/commands.js` — player-visible SpotClear/Habitat Fell/re-read messages are plain English.
- `src/Ui/multi/tutorial/lessons/01-reading-releasing.js` — Step 11 now targets History and says Growth & Response (one sentence plus `showMe.pane`).

Fence extensions were explicitly authorised by the owner for `api.js`, `commands.js`, `map/renderer-svg.js` and that single tutorial lesson file. All other changes are inside the original allowlist. No forbidden directory was touched.

## Requirement status

| # | Requirement | Status | Notes |
|---|---|---|---|
| R1 | N/S/E/W pan buttons in 2D and 2.5D | Source-verified | Pad restored; 2D fit/disabled states kept; browser layout untested |
| R2 | 1–5 + Spacebar + truthful `?` reference | Source-verified | Space only with a Crop Tree and a ticked competitor; no repeat/scroll; typing/dialog excluded; W now pans |
| R3 | Undo pending Fell + plain-English conflict | Source-verified | Button beside tree actions; one-click remove-then-crop; no raw codes in reviewed paths |
| R4 | Basal area 1 dp, no truncation, no false 15 % | Source-verified | Same `basalAreaReduction()` as Chapter 1; guard forces sub-15 values to 14.9 |
| R5 | Growth & Response in History; hook for Step 11 | Source-verified | Learn is lessons-only; `data-tour="history-growth-response"`; Step 11 target and copy updated |
| R6 | Scenario 1 planting oak/beech only | Source-verified | Uses the existing starter-recipe identity; Scenario 2/custom unchanged |

## Verification actually performed (independent coordinator runs at the reviewed head)

- `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` → **Build succeeded, 0 warnings, 0 errors**.
- `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` → **MODULE-GRAPH PASS**, 39 modules, acyclic, all reachable, **1** module script tag.
- `node --test tests/theme/theme.test.mjs` (via mapped `Z:` drive) → **PASS 27 checks**, pass 1 / fail 0.
- `multi.html` → **1** `<script>`, **0** `style=` attributes, **0** inline `on*=` handlers.
- Diff scope checked; no `src/Core/**`, `map/view25d/**`, `encyclopedia/**`, other `tutorial/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**` or `.p0ref` change.
- Pinned `.p0ref` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` unchanged before and after builds.

## Not verified / residual risks

1. **No browser or rendered verification at all.** The packet required skipping screenshot matrices, Edge, `selftest.sh`, Core.Tests and Unity. Layout at 1280×720 and 1920×1080, pad click/drag behaviour, Space focus handling, alerts/announcements, Step 11 landing and the Plant list are source-verified only.
2. **2.5D mouse bindings:** the actual engine view rotates on left-drag and pans on right-drag. The controls card documents reality, not the owner's "right-drag rotate" wording. Owner decision still needed.
3. **W no longer opens the Work Plan** (it pans); the Work Plan keeps its tab. Confirm this is the desired trade.
4. **Tutorial copy ownership:** the Step 11 sentence was changed under explicit owner authorization; the tutorial lane should still review it as part of its own copy.
5. **Older browser tests may fail:** `tests/floating-tutorial-ux/drive-floating-tutorial.mjs` expects `compare1` on Learn; other suites may expect the old remove-button position, `% reduction` format or Then vs. Now in Learn. None were run.
6. **Prune interval text is species-independent** ("pruned too recently"); the engine's minimum gap (5 years Sitka / 3 broadleaves) is not shown in the batch summary.
7. **Executed model identity is UNKNOWN** for every delegated run; only requested/resolved identities and receipts were observed.

## Owner manual checks (when a browser run is authorised)

1. Build and launch: `cd Tools/MultiRackSitkaP1Lab`, ensure the pinned `.p0ref` exists, `~/.dotnet/dotnet run --project src/Ui/SitkaP1.Ui.csproj`, open the printed `http://127.0.0.1:<port>/s/<capability>/multi`.
2. At 1280×720 and 1920×1080: the N/S/E/W pad is visible beside +/−/fit and does not overlap the mini-map or lens bar; each button pans in 2D (after zooming in) and in 2.5D.
3. Select a Crop Tree, tick 1–5 competitors, press Space: the ticked trees enter the Fell Plan; Space does not scroll or press a focused button; Space does nothing in a text field or dialog.
4. Mark a tree Pending Fell: **Remove from Fell Plan** appears beside the tree actions. Click Crop on it: plain English plus **Remove Fell Mark & Set as Crop Tree**; the result is a Crop Tree with no raw code visible.
5. Work Plan: the basal before→after reading wraps fully; a 14.7 % cut reads `14.7 % reduction`.
6. History (More → Results): Growth & Response shows the earlier-versus-now comparison; Learn contains lessons only; Tutorial Step 11's Show me lands on History.
7. Scenario 1 starter: Plant offers only Sessile oak and European beech; Scenario 2 and a custom woodland still offer the full eligible list.

## Next authorised action

Single integrator combine of `feat/multi-2d-playtest-ui-controls-v1` into the integration line, with the three review branches as evidence. This lane performs **no merge** and claims **no integration or owner acceptance**.

## Coordination record

Routing decision `ow-20261207-playtest-ui-controls`; append-only ledger at `Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/routing-ledger.jsonl` (25 lines, portable fallback; Runtime unavailable). Task packet: `TASK-PACKET-BUILDER.md`. Builder handoff: `HANDOFF-IMPLEMENTATION.md`.
