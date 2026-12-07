# Final Closeout Handoff — Playtest Fixes Lane 2 (base-corrected)

**Status: IMPLEMENTED, REVIEWED (R7 APPROVED on the required base), PUSHED, NOT MERGED, NOT OWNER-PLAYTESTED.**

This document supersedes `CLOSEOUT-HANDOFF.md`, which records the earlier R1–R3 pass against the wrong parent base and is retained as history.

## Identity and lane

- Repository: `https://github.com/jermur788/CCF`
- **Required base:** `13d4d5d785333b215d87569abac34c6f8998b677` (`origin/integration/2d-sim`, Lane 1 combine) — confirmed an ancestor of the branch.
- **Base merge:** `281b48a4782dd4bda9fef9c12718ff8f62765457`, parents `b4ec9113975f2156b1452f6265590049d55d9b3a` and `13d4d5d7…`. No conflicts.
- **Reviewed code head:** `454232db37caec71fad4eb4b869f5852c5fc165c`
- **Docs tip:** the commit adding this file (code unchanged by it).
- Feature branch: `feat/multi-2d-playtest-ui-controls-v1`
- Worktree: `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-PlaytestUIControls-20261207`
- Protected `origin/main`: `bdeb6a324acaf4129c10fb0846faac8b64974360` — unchanged.
- No merge into integration or main, no force-push, no rebase, no Unity/asset/Core work.

## Why a base correction was needed

The first pass was built on `13250246`, the parent of the packet-required base, so it did not contain Lane 1's merged 2.5D strategy-camera work. The R1–R3 approvals were therefore scoped to the wrong base. Merge `281b48a4` brought the required base in without rewriting history; `adapter.js` and `geometry.js` at the final head are byte-identical to `13d4d5d7`, so Lane 1 is preserved, not reverted. All subsequent review rounds were scoped to the corrected base.

## Review history

| Round | Branch | Head | Verdict | Scope |
|---|---|---|---|---|
| R1 | `review/multi-2d-playtest-ui-controls-v1` | `abc05acd` | NEEDS CHANGES | Wrong base `13250246` |
| R2 | `…-v1-r2` | `efe18bce` | NEEDS CHANGES | Wrong base |
| R3 | `…-v1-r3` | `37224d53` | APPROVED | Wrong base — superseded |
| R4 | `…-v1-r4` | `41ca2dcd` | NEEDS CHANGES | Corrected base; base/fence/double-pan/R1/R3–R6 PASS; help-card copy FAIL |
| R5 | `…-v1-r5` | `39be2f92` | NEEDS CHANGES | One WASD/arrows claim FAIL; other three rows PASS |
| R6 | `…-v1-r6` | `dc4d9b9b` | NEEDS CHANGES | Widget-precedence clause FAIL under pointer-over capture |
| **R7** | `…-v1-r7` | **`0652701f`** | **APPROVED** | Final copy delta; all claims PASS |

The acceptance basis is **R7**. R1–R3 remain historical evidence only.

## What changed vs `13d4d5d7` (19 paths)

- `main.js` — N/S/E/W pad wiring, keyboard pan, safe Spacebar competitor queueing, PendingFell Crop conflict interception with one-click swap, Scenario 1 starter flag, Step 11 next-action target.
- `map/renderer-svg.js` — additive 2D left-drag pan with click suppression and final-frame flush.
- `modes/interactive.js` — Scenario 1 plant list restriction and lock-message cleanup.
- `multi.html` — Remove from Fell Plan beside tree actions, Growth & Response in History, Scenario 1 note, controls-dialog headings.
- `multi.css` — pan pad, basal metric wrapping, layout helpers.
- `panels/work-plan.js` — 1-dp basal reduction with sub-15% guard; batch-prune plain-English fallback.
- `panels/inspector.js` — Remove from Fell Plan label/aria and plain-English crop note.
- `panels/fell-draft.js` — refusal/guard codes only in data attributes; Crowding share header.
- `panels/time-history.js`, `dialogs/saves.js`, `dialogs/woodland.js` — raw-code text removed.
- `store.js` — truthful shortcuts reference, including the final WASD/arrows wording.
- `api.js` — refusal/guard/budget/lock alerts carry codes only in `data-refusal-code`.
- `commands.js` — player-visible SpotClear/Habitat Fell/re-read messages in plain English.
- `tutorial/lessons/01-reading-releasing.js` — Step 11 targets History / Growth & Response (owner-authorized single-file exception).
- `Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/**` — task packet, implementation handoff, routing ledger, review history.

No `src/Core/**`, `map/view25d/**` edit, `encyclopedia/**`, other `tutorial/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**` or `.p0ref` change.

## Requirement status

| # | Requirement | Status | Notes |
|---|---|---|---|
| R1 | N/S/E/W pan buttons in 2D and 2.5D | Source-verified (R4 PASS) | Pad wired to `setCamera({kind:'pan'})`; base adapter handles PAN. Browser click/layout untested. |
| R2 | 1–5 + Spacebar + truthful `?` reference | Source-verified (R7 PASS) | Space requires Crop Tree + ticked competitor, cancels defaults, excludes typing/dialogs. Card now states only true claims. |
| R3 | Undo pending Fell + plain-English conflict | Source-verified (R4 PASS) | Button beside tree actions; one-click remove-then-crop; no raw codes in reviewed paths. |
| R4 | Basal area 1 dp, no truncation, no false 15% | Source-verified (R4 PASS) | Same engine-derived helper as Chapter 1; full-width wrapping metric. |
| R5 | Growth & Response in History; tour hook | Source-verified (R4 PASS) | `data-tour="history-growth-response"`; Learn is lessons-only; Step 11 targets History. |
| R6 | Scenario 1 planting oak/beech only | Source-verified (R4 PASS) | Starter-recipe identity; Scenario 2/custom unchanged. |
| R7 | Shortcut-card truthfulness | Source-verified (R7 APPROVED) | 2.5D glide scope, Crop toggle, 1–5 fallback, `?` opener, no widget-precedence claim. |

## Verification actually performed

Independently by the coordinator at `454232db`, and repeated by R7:

- `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` → **0 warnings, 0 errors** (SDK 8.0.133/134).
- `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` → **PASS**, 39 modules, acyclic, all reachable, **1** script tag.
- Theme suite with Windows Node via the `Z:` mapping → **PASS 27 checks**, 1 pass / 0 fail. (Windows Node cannot read the `\\wsl.localhost` UNC path; this is an environment artifact, not a product failure.)
- `multi.html` → **1** `<script>`, **0** inline `style=`, **0** inline `on*=`; `git diff --check` clean.
- `.p0ref/SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after.
- `git diff --name-only 13d4d5d7..HEAD` = the 19 fenced paths above.

## Not verified / residual risks

1. **No browser or rendered verification.** Pad clicks, layout at 1280×720/1920×1080, Space focus behaviour, alerts, Step 11 landing, Plant list and the rendered `?` card are source-verified only.
2. **Owner playtest not performed.** This is the gate that actually closes player acceptance.
3. **Older test suites may disagree.** `tests/floating-tutorial-ux` still expects the Learn comparison; `tests/view25d-management-graphics` drivers expect the removed middle-click quick mark and the pre-Lane-1 mouse mapping. None were run.
4. **W no longer opens the Work Plan** (it pans); the Work Plan keeps its tab. Owner should confirm the trade.
5. **Middle-click row removed** because base `13d4d5d7` no longer supports 2.5D middle-button quick mark.
6. **Executed model identity is UNKNOWN** for all delegated runs; only requested/resolved identities and receipts were observed.
7. **Dashboard synchronization** not performed; coordination remains with the Manager.

## Owner manual checks (when a browser run is authorised)

1. Build and launch: `cd Tools/MultiRackSitkaP1Lab && ~/.dotnet/dotnet run --project src/Ui/SitkaP1.Ui.csproj`, open the printed `/s/<capability>/multi` URL.
2. At 1280×720 and 1920×1080: N/S/E/W pad visible beside +/−/fit; each pans in 2D (after zoom) and 2.5D.
3. Crop Tree + 1–5 ticked + Space: ticked trees enter the Fell Plan; Space does not scroll or press a focused button; inert in fields/dialogs.
4. Pending Fell tree: **Remove from Fell Plan** beside tree actions. Crop on it: plain English plus **Remove Fell Mark & Set as Crop Tree**.
5. Work Plan: basal before→after wraps; a 14.7% cut reads `14.7% reduction`.
6. History → Growth & Response shows the comparison; Learn has lessons only; Step 11 Show me lands on History.
7. Scenario 1 Plant offers only Sessile oak and European beech; Scenario 2/custom offer the full list.
8. Open `?` and confirm the WASD/arrows row reads truthfully in both 2D and 2.5D.

## Next authorised action

Single integrator combine of `feat/multi-2d-playtest-ui-controls-v1` into the integration line, with the R4–R7 review branches as evidence. This lane performs **no merge** and claims **no integration or owner acceptance**.

## Coordination record

- Decision id: `ow-20261207-playtest-ui-controls`
- Append-only ledger: `Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/routing-ledger.jsonl` (portable fallback; Runtime unavailable).
- Task packet: `TASK-PACKET-BUILDER.md`; builder handoff: `HANDOFF-IMPLEMENTATION.md`.
