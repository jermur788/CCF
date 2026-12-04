# FINAL ORCHESTRATION HANDOFF — Scots Pine 2.5D stand-view plug-in

**Status: INDEPENDENTLY REVIEWED — `INTEGRATION DECISION: APPROVE` (R4) · PUSHED FOR INTEGRATION · NOT MERGED · EDGE/CDP BROWSER QUALIFICATION STILL OPEN.**

## 1. Task and authority
- Task `mrk-multi-2d-scots-pine-25d-v1`: wire the approved Pass 3 Scots Pine model into the 2.5D stand view alongside Sitka spruce, Sessile oak and European beech, preserving the MapRenderer contract and WebGL instancing.
- Base: `610d9296f3b1d4fa39750d4bd8776a3fe650557d` (`origin/integration/2d-sim`).
- Feature branch: `feat/multi-2d-scots-pine-25d-v1` @ `370bcb6b8a50277f84206d1f7c40b76e9e44fcd4`.
- Final review branch: `review/multi-2d-scots-pine-25d-v1-r4` @ `d4d660bbde48269e6907ea376ede74f720c102f9` plus this handoff/ledger commit.
- Repair 3 parent is pinned at `1574a28d3e79cc401fb36d9037182124eb2b7b16`; the driver-only delta is exact and not rebased.
- No merge has been performed. `origin/main` was not touched.

## 2. Final decision and review chain
| Review | Reviewer | Candidate | Result |
|---|---|---|---|
| R1 | Codex GPT-6.2 Sol, medium | `069f951a` | NEEDS CHANGES — 18 PASS / 3 FAIL / 4 NOT TESTED |
| R2 | Codex GPT-6.2 Sol, medium | `82391bbb` | NEEDS CHANGES — 19 PASS / 2 FAIL / 6 NOT TESTED |
| R3 | Codex GPT-6.2 Sol, medium | `1574a28d` | NEEDS CHANGES — 23 PASS / 2 FAIL / 6 NOT TESTED (driver findings only) |
| **R4** | **Codex GPT-6.2 Sol, medium** | **`370bcb6b`** | **APPROVE — 8 PASS / 0 FAIL / 3 NOT TESTED** |

The R4 review reproduced both R3 driver failures on the old driver and confirmed the repair under the inspected control flow and mock evidence. The R4 `APPROVE` is scoped to the driver delta and the previously verified runtime/asset gates; Edge/CDP browser qualification remains open.

## 3. Delivered implementation
- New offline `view25d/assets/pack-pine.py` (stdlib, SHA-256 pinned): nine Pass 3 GLBs (3 seeds × LOD0/1/2), six shared 1k textures, `COLOR_0` tint, reproducible `--check`.
- Separate generated `PINE_PAYLOAD_*` block in `view25d/geometry.js`; V2 ASSET and GROUND blocks remain byte-identical to base.
- Nine pine models: seeds 01/02/03 → art variants `mature`/`dominant`/`suppressed`; reference H 20.0 m, DBH 0.36 m, crown base 11.8 m, crown radius 3.1 m; existing `assetTreeTransforms` unchanged.
- `scots-pine` on the supplied-asset path only; no procedural pine cone. Three shared materials per mount (lower bark, one upper-bark/branch, foliage), six shared textures, no per-tree copies, `InstancedMesh` batching retained.
- High-severity pick fix: pine opaque bark batches join `pickableTreeMeshes` with per-bucket lookup and bounding-sphere reset; foliage cards excluded; invisible proxies retained. Exact review ray resolves to `MA-P-0001`; 0/1,411 opaque-bark grid misses.
- CORE (V2+ground) and PINE readiness separated; CORE rebuilds independently of pending pine; pine hidden (proxies only) while pending/failed and never procedural.
- Driver-only repair 3: E08 now propagates any later hard-gate/E10/remount/E14 failure with the failing stage; E13 baseline and post-remount counters use the same fit-camera + forced LOD0/1/2 warm-up.

## 4. Verified gates
At `1574a28d` (runtime/asset gates): Release build 0/0; module-graph PASS; U01–U07 PASS (31 / log / 30 / 13 / 17 / 14 / 10 assertions); `pack-pine --check` PASS; `pack-assets --check` PASS; V2/GROUND byte-identical to base; PINE unchanged; diff scope clean; all six feature commits carry `Executed-By: claudeAgent/claude-opus-5-5/high`.

At `370bcb6b` (R4 driver delta): `git diff --name-only 1574a28d..HEAD` = driver + `REPAIR-HANDOFF-3.md` only; zero diff under `src/**`, other tests, build/Assets/Packages/ProjectSettings/Docs-Project; `node --check` PASS; targeted probe: E08 FAIL for initial/second-gate/second-remount with stage, valid PASS; E13 stable `[20,20,20,20,20,20,20]` PASS, orbit growth `[20,24,20,24,20,24,20]` FAIL; old driver reproduces both R3 bugs; U06/U07 PASS (extra read-only check).

## 5. Open limitation and residual risks
- **Edge/CDP and live WebGL counters are NOT TESTED.** The configured Windows Node/Edge were unavailable. Browser picking, real geometry/texture counters, FPS, pick latency, GPU residency and visual appearance (two-tone bark, tint, foliage normals, marks near crown tips) still need the qualified host.
- **Low, diagnostic wording:** after an E14 failure, the generic abort message says "remaining E1x pine checks not run" although E14 is the last check. E08/E14 still record the correct failure stage. Cosmetic; no fix required for the R4 decision.
- Hidden pine on texture/payload failure is still pickable through proxies; management marks may float over an invisible tree. Deliberate trade-off for "never the procedural cone".
- Pine foliage tips reach y≈21.009 m against 20.5 m overhead anchors; marks may clip.
- Served `geometry.js` is 13.1 MB; parse/decode/GPU cost unmeasured.
- Two readiness rebuilds on a cold mount; browser cost unmeasured.

## 6. Repository state and push
- Feature branch: `feat/multi-2d-scots-pine-25d-v1` @ `370bcb6b`.
- Review branch: `review/multi-2d-scots-pine-25d-v1-r4` @ `d4d660bb` + this docs commit.
- Both branches are pushed to `origin` as part of this handoff; neither is merged. `origin/main` was not touched.
- No rebase onto newer trunk; base remains `610d9296` and the driver repair parent remains `1574a28d`.

## 7. Routing record
- `routing-ledger.jsonl` in this folder; key IDs: `dec-scots-pine-25d-review-01`, `dec-scots-pine-25d-repair-01`, `dec-scots-pine-25d-rereview-01`, `dec-scots-pine-25d-repair-02`, `dec-scots-pine-25d-rereview-02`, `dec-scots-pine-25d-repair-03`, `dec-scots-pine-25d-rereview-03`, `dec-scots-pine-25d-final-02`.
- Portable fallback store; Runtime unavailable; not canonical Runtime persistence.
- Final builder route: `claudeAgent / claude-sonnet-5-5 / medium`; final reviewer: `codex / gpt-6.2-sol / medium` (fresh context, different family).

## 8. Next authorised action and stop conditions
- **Next:** integration decision on `origin/feat/multi-2d-scots-pine-25d-v1` at `370bcb6b`, then a Windows/Edge run of `run-view25d-slice-edge.sh` on the integrated candidate to close the `NOT TESTED` items. Integration/merge remains with the owner or authorised Integrator; this handoff stops before merge.
- **Do not** treat the R4 `APPROVE` as browser qualification, performance acceptance or player acceptance.
- **Do not** merge into `origin/main` or `origin/integration/2d-sim` without the separate integration decision.
- Keep the approved pine geometry, textures, PINE block and reference dimensions unchanged if any follow-up work occurs.

## 9. Evidence locations
- Candidate: `feat/multi-2d-scots-pine-25d-v1` @ `370bcb6b`; prior runtime candidate `1574a28d`.
- R1: `INDEPENDENT-REVIEW.md` @ `7484156b`.
- R2: `INDEPENDENT-REVIEW-R2.md` @ `085b0c18`.
- R3: `INDEPENDENT-REVIEW-R3.md` @ `e9f31290`.
- R4: `INDEPENDENT-REVIEW-R4.md` @ `d4d660bb`.
- Builder: `BUILDER-HANDOFF.md`, `PINE-INTEGRATION-NOTES.md`, `REPAIR-HANDOFF.md`, `REPAIR-HANDOFF-2.md`, `REPAIR-HANDOFF-3.md`, `v2-parity-cmp.mjs`.
- Probe: `/media/jer/Files/CCF/Operations/CCF-Multi-2D-ScotsPine25d-Repair3-Probe-20261204/probe.mjs` (outside the repository).
- Payload provenance: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pine-provenance.json`.
