# Coordinator handoff — Year-0 central rack clearance (Core)

- **Task:** `CCF-YEAR0-RACK-CLEARANCE-20261204`
- **Date:** 2026-12-04
- **Coordinator:** DeepSeek V4.1 Flash (read-only coordination; no code, tests or review authored by the coordinator)
- **Status:** **CORE REVIEW APPROVED — NOT INTEGRATED, NOT MERGED**
- **Reviewed candidate:** `7b44dceeca1616293cd294a8cca9f7c7f6e3c38c`
- **Feature branch:** `feat/multi-2d-year0-rack-clearance-core-v1`
- **Pinned base:** `origin/integration/2d-sim` @ `d3e8ec8602fc0428ffbe481739a09cec23a20377`
- **Protected `origin/main`:** `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched)
- **Worktree:** `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Year0RackClearance-20261204`

## Objective and authorization

The owner's one-shot packet authorized a Core-only change to the starting woodland generator: the Scenario 1 tutorial starter stand (40 x 40 m, 2 racks, pure Sitka, age 25, 1800 stems/ha, seed 20261130) must leave a 4.0 m unplanted Year-0 extraction corridor from X = 18.0 m to X = 22.0 m across the full 40 m length, centred on the shared rack boundary at X = 20.0 m. Stems outside the corridor must keep their exact positions and biological traits; the living count must fall naturally; every other recipe must be byte-identical.

Allowed writable paths were limited to `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/**`, `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/**`, `Tools/MultiRackSitkaP1Lab/tests/Core/Corridors/**` and `Docs/Handoffs/MultiRack-Simulation-20261204/year0-rack-clearance/**`. `src/Ui/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `src/Core/Saves/**`, `origin/main`, `origin/integration/2d-sim` and the frozen baselines were excluded. No merge was authorized.

## What changed (six paths, base `d3e8ec86` to `7b44dcee`)

- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/Year0RackClearance.cs` (new) — exact starter predicate (shape + seed 20261130) and the corridor built from the existing `CorridorBoundaryPolygon` + `Year0RackLayoutGenerator` geometry (`IsInsideUnplantedRack`, 4.0 m rack at X = 20 m).
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs` — `Generate(recipe, bool clear)` seam; when clearing, drops stems inside the strip immediately before `AssignIds` and never replaces or shifts them. `Generate(recipe)` follows the **persisted recipe flag**, not the stand shape. `CreateSession` sets the flag only for the exact newly created starter. `TotalStems` reports the actual roster count.
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs` — persisted `ClearYear0RackCorridor` opt-in. The canonical key `clearYear0RackCorridor` is appended **only when true**, so every existing recipe keeps byte-identical bytes and hashes. `RequireValid` rejects the flag outside the exact starter. The genesis/save block already delegates to this codec, so no `Saves/` edit was needed.
- `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Year0RackClearanceTests.cs` (new, nine tests) and `Program.cs` (one registration line).
- `Docs/Handoffs/MultiRack-Simulation-20261204/year0-rack-clearance/BUILDER-HANDOFF.md`.

## Gate matrix (independently re-run by the coordinator on `7b44dcee`)

| Gate | Result |
|---|---|
| Release no-incremental solution build | **0 warnings / 0 errors** |
| `Core.Tests` | **404/404 passed, 0 failed** (399 + 5 net new; nine Year-0 tests all PASS) |
| `Corridors.Tests` | **75/75 passed, 0 failed** (fingerprint `0fa9079a1b5ec936`) |
| Fence | Exactly the six allowed paths; no `Saves/`, `Ui/`, `StrictJson.cs`, `Assets`, package or `ProjectSettings` change |
| Protected state | `origin/main` unchanged; `.p0ref` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`; no P0 rebuild |
| Frozen anchors | Primary preset `d79fabccf3a9447666c436a08c04895c58934fde19c5b5aaf072103612ae4fde`; pure Sitka `de0eb3f63d13423336348d3cd4f398b9c4f6ce23d77578e902c25960265a5945` |

## Behavioural evidence

- **New starter:** 252 living stems (288 − 36), 126 per rack, **zero stems with 18.0 m <= X <= 22.0 m**.
- **Determinism:** every retained stem matches the uncleared control exactly on position, age, DBH, height and species; the removed set is exactly the control stems inside the strip; no re-selection or shifting. Tree IDs are renumbered because `AssignIds` runs after filtering; positions/traits are unchanged.
- **Legacy genesis preserved:** the unflagged starter recipe hash is `04a4936e32b69e519449b2964606009433caae19b5cb0b4e73784a3e5619ce04` and its content hash is `5aece0857ee5fe342ad76d2cc9a6c3d05f13fa0ac5c6345c19b2f042901e55f5`; it still generates 288 trees.
- **New flagged genesis:** recipe hash `b4ea73cf62b3056b27894a4b841cae1714b91673ee0619abc810bc919b64ff68`, content hash `a26e7517d3f28e4503bff2c5c0d9317dc7da85b64d45236d48d789f118f052d2`. The same stems under the unflagged test-control identity still produce `a5fd5dc11da6a6d5bcd8bcd4033d6f09d52a4002e40ec437de64ac3aea24ab85`.
- **Save/restore:** real in-memory `CaptureSaveBytes -> SaveV3Codec.Decode -> RestoreFromV3` probes restore the legacy 288-tree save and the new 252-tree save with **no refusal**; the flag appears only in the new save. Crossed recipe/genesis identities are still rejected with `SaveRecipeGenesisMismatch`.
- **Other seeds untouched:** seed 1234 keeps 288 trees and content hash `36cb19e0c4985f2c573fcb558c3233abf2569b195d1059bac8f433b28d3f3af5`; `Generate` and `CreateSession` both leave it uncleared.

## Independent reviews

- **Original review (NEEDS CHANGES):** `review/multi-2d-year0-rack-clearance-core-v1` @ `915a9d277900f0a3368a54d86dc5adec51f73f2e`. Reviewer: GPT-6.1 Sol, fresh read-only context. F-01 legacy save restore and F-02 seed scope were both reproduced; the original candidate `751a4f47` was not approved.
- **Focused re-review (APPROVE):** `review/multi-2d-year0-rack-clearance-core-v1-r2` @ `f541e6290390baa9d28d953b288a3a45923ca2b5`. Reviewer: GPT-6.1 Sol, fresh read-only context. F-01 and F-02 are CLOSED; no new blocking finding. Verdict: **`INTEGRATION DECISION: APPROVE`** for the bounded Core repair. This is review approval, not integration, UI verification or owner acceptance.

## Routing and continuity

- Routing decisions: `ow-y0rc-20261204-builder-01` (attempts `att-y0rc-20261204-builder-01`, `-02`), `ow-y0rc-20261204-reviewer-01` (attempt `-01` failed on provider quota before work; `-02` GPT-6.1 Sol), `ow-y0rc-20261204-rereview-01`.
- The append-only ledger is the portable fallback at `/home/jer/.ccf-orch/year0-rack-clearance-20261204/routing-ledger.jsonl` (`store: portable-fallback`, `runtime: unavailable`, `canonical_persistence: false`). It is outside the repository by design; no Runtime task service was available.
- Clarification returns: **0**. No worker asked a question or needed a mid-run answer.
- `origin/integration/2d-sim` was observed moving to `e80f34200d64297f72a7042c6bf8258c37cc4d68` after the pinned base. This branch is **not rebased**; all comparisons use the immutable `d3e8ec86` review base.

## Residual risks and not-tested items

- **UI reconciliation required before player-facing integration.** The UI preview path calls `Generate(recipe)` on an unflagged recipe and therefore still shows the nominal 288 for the starter shape; the tutorial copy says "about 288 trees" and `tests/tutorial-flow-fix/drive-tutorial-flow.mjs` asserts `livingCount === 288`. These are disclosed, out-of-fence dependencies for a separate UI lane; they were not edited or silently waived.
- Browser/UI/Unity/rendered/player verification was **not run** and is not claimed.
- Real archived user saves were **not** opened; the compatibility evidence is a controlled legacy-equivalent reproduction through the real save/encode/decode/restore path, checked against pinned legacy hashes.
- **R2-O1 (LOW, non-blocking):** the internal `ForestMakerRecipe.Decode(JNode)` helper alone accepts an explicit `false` flag, although the byte-array ingress and the save block reject it through canonical re-encoding. All supported byte/save ingresses are strict; a future direct `JNode` caller must preserve the outer canonical comparison or tighten the helper.
- Integration into `integration/2d-sim` is **not** performed. The moving base tip must be reconciled by the owner/Manager under a separate integration authorization.

## Next authorized action and stop conditions

The owner/Manager may now (a) authorize a separate UI-lane reconciliation of the 288-copy and browser assertion, and (b) decide whether to integrate `7b44dcee` after reconciling the moving base. Do not merge without that separate authorization. Stop if the reviewed SHA, the fence, the pinned base or the protected refs change.

## Evidence

- `Docs/Handoffs/MultiRack-Simulation-20261204/year0-rack-clearance/BUILDER-HANDOFF.md`
- `Docs/Handoffs/MultiRack-Simulation-20261204/year0-rack-clearance/INDEPENDENT-REVIEW.md` (re-review on r2; original review on the original review branch)
- Coordinator gate logs: `/tmp/ccf-gates.log`, `/tmp/ccf-core.log`, `/tmp/ccf-corr.log` (external; hashes recorded in the routing ledger).
