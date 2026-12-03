# ORCHESTRATOR RESULT — Canopy-height management marks (owner Option 1)

**Task:** CCF-2D-25D-CANOPY-20261202
**Date:** 2026-12-03
**Orchestrator:** `opencode-go / deepseek-v4.1-flash` (T3 session `a99e03c0`, coordination only, read-only on source)
**Writer:** `claudeAgent / claude-opus-5-5` (effort high), sole source writer
**Reviewer:** `antigravity / gemini-4-neon` (thought level high), independent, fresh thread

## 1. State

| Dimension | State |
|---|---|
| Implementation | **IMPLEMENTED ON TASK BRANCH** |
| Independent review | **APPROVED** — 0 blocker / 0 major / 0 minor / 0 open in-scope nit |
| Integration | **NOT INTEGRATED** — no merge to `integration/2d-sim` or `main` |
| Owner acceptance | **NOT CLAIMED** — owner visual playtest and 2D Manager G4 remain |
| Unity | Not required, not used |
| Dashboard | Not published from this session — outstanding operational item |

## 2. Exact revisions

| Item | SHA |
|---|---|
| Base (previously APPROVED) | `3cdfea30fcab54da61c8566c62f16a97d53760f2` |
| Initial canopy-marks code | `b38ad1f919e7677cedbac6d10bae6ab75106ec82` |
| Initial candidate | `9972517a05dd65905188cf6493e5857bdb8d5589` |
| Repair 1 code | `70fd3b9a8d73223fa7fb487ac60ccca7d02fffdd` |
| **Final candidate HEAD** | `9169983f7b98ae9a254c6824abb1c3fcb0d790bd` |
| Round-1 review decision | `253d2c10ec7df485adf359ad0052fb0fd9bd0226` |
| **Round-2 final decision** | `7303c1fbfb1d5e9c33b9fe28bccd7ae7c462f6dd` |
| Declared trunk base | `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` |
| Current `integration/2d-sim` (moved by another lane) | `4aa74016c134e4527628982646f6cdea01eb7f5d` |
| Protected `origin/main` (untouched) | `bdeb6a324acaf4129c10fb0846faac8b64974360` |

Branches: `feat/multi-2d-view25d-canopy-marks-20261202-v1` (implementation), `review/multi-2d-view25d-canopy-marks-20261202-v1` (decision). Neither merged.

## 3. Verdict (verbatim)

> **Final Verdict: APPROVED**
>
> - **Candidate HEAD:** `9169983f7b98ae9a254c6824abb1c3fcb0d790bd` (Repair 1 code commit `70fd3b9a8d73223fa7fb487ac60ccca7d02fffdd` on `feat/multi-2d-view25d-canopy-marks-20261202-v1`)
> - **Report Commit SHA:** `7303c1fbfb1d5e9c33b9fe28bccd7ae7c462f6dd` on `review/multi-2d-view25d-canopy-marks-20261202-v1`
> - **Finding Dispositions: `0 BLOCKER / 0 MAJOR / 0 MINOR / 0 open in-scope NIT`** (Round 1 Findings 1 [MAJOR], 2 [MAJOR], 3 [NIT] all RESOLVED)
>
> Round 1 was **NEEDS CHANGES** (0 blocker / 2 major / 2 nit) on `9972517a`: competitor arcs spiked 20–30 m from a 4×-amplifying lift formula, and unconditional `depthTest = false` drew marks through solid terrain and bled badges across racks at legal low orbit angles.

The reviewer explicitly judged the two open judgement calls: the 14 remaining tall arcs are a legitimate clearance requirement (all pass over a taller intervening crown, `minCrownClearanceM = 0.578 m`, `maxRiseOverEnvelope = 0.600 m`), and the depth-tested occlusion trade-off is **acceptable and strictly preferable to X-ray** because it aligns visuals with 3D depth and picking truth.

## 4. What shipped

All tree-level management marks and the 10 m spacing ring now sit above the canopy:

- Crop halo + `C`, selection brackets, competitor rings, Pending/Approved Fell and Prune rings and badges float 0.50 m above each tree's `groundElevationM + heightM`.
- Competitor links are bounded arches over the local crown envelope (0.6 m rise), clearing crowns by ≥0.50 m; the 4× spire bug is gone (`maxApexY` 54.57 → 27.97 m, `maxRise` 34.32 → 7.20 m, `minClearance` 0.578 m).
- The 10 m spacing ring is a true horizontal 10.0 m radius at `maxLocalTopY + 0.65 m`, with a stem to the focal halo.
- All 12 overhead materials are depth-tested (`depthWrite = false`) and whole-symbol badge occlusion is restored: **0** marks drawn through cover, **0** badges visible through terrain, and a click at 76° over a back-rack ring selects the foreground tree.
- Ground items unchanged (borders, ruler, soil, undergrowth, Spot Clear, stumps, logs, snags, shelters); crown transparency remains optional.
- Dead-tree top height now honours `standsAsSnag`.

Owner-directed deviation recorded: the MG quartet describes ground-projected marks; this directive supersedes placement only, with metric truth unchanged. The spec amendment remains a separate docs task.

## 5. Evidence

| Check | Result |
|---|---|
| Debug + Release builds (.NET 8.0.133, `--no-incremental`) | 0 W / 0 E each |
| `module-graph.mjs` | PASS — 31 modules, acyclic |
| `test-mg-units.mjs` | 58/58 (new assertions fail 5/58 on the pre-repair code) |
| `test-asset-geometry.mjs` | 38/38 |
| `run-mg-linux.sh` | **104 passed, 0 failed** (47 @1920, 46 @1280, server 8, perf 2) |
| MG-13 structure (1,440 trees) | unselected 33 calls (identical); selected 43 vs 42 (+1 stem); reduced 52 vs 51 |
| Payload | `7fbb3c6ef00ca04295e71588ebecc106fff41314178bfc0b452288a53ad07017` |
| Fence | exact 7 allowlisted files across the whole task; repair 3 files; zero protected paths |

Screenshots (outside the repo), opaque crowns:
- `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/canopy-crop-selected-10m-ring-opaque-1920x1080.png`
- `.../canopy-competitors-pending-approved-opaque-1920x1080.png`
- `.../canopy-overview-greyscale-opaque-1920x1080.png`
- `.../canopy-crop-selected-10m-ring-opaque-1280x720.png`
- Builder manifest `SHA256SUMS.txt`; reviewer evidence `review/` (56 files) and `review-r2/` (72 files), each with its own manifest.

## 6. Residual risks

1. **Billboard material inherited `depthTest: false`.** The 3D overhead marks are depth-tested, and uphill crowns hid 3/3 downhill badges on every wooded slope tested. But `createBillboardMaterial` inherits `depthTest: false` from the base, and the CPU occlusion test checks crown cylinders only — a completely treeless, clear-cut steep ridge could still project a badge over bare terrain. Pre-existing, not introduced here; worth a small follow-up.
2. **Real GPU NOT TESTED.** All runs are SwiftShader software WebGL2.
3. **Occlusion trade-off.** Marks behind a taller foreground neighbour are partially hidden at steep angles; 8 badges are hidden whole at 72° in the dense stand. Accepted by the reviewer as preferable to X-ray; the owner may still prefer otherwise.
4. **MG quartet amendment** still pending.
5. **Integration trunk moved** to `4aa74016`; G4 will need a clean reconciliation and a delta re-qualification.
6. **Dashboard sync not performed.**

## 7. Launch command

```bash
cd /media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-View25dCanopyMarks-20261202/Tools/MultiRackSitkaP1Lab && dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug && dotnet src/Ui/bin/Debug/net8.0/sitkap1-ui.dll fixtures/derived
```

Open the printed `/s/<capability>/` URL + `multi`, create a woodland, press **2.5D Stand**, select a tree, mark it Crop, tick competitors.

## 8. Routing record

Ledger: `/media/jer/Files/CCF/Verification/View25dCanopyMarks-20261202/orchestration/routing-ledger.jsonl`

- `DEC-003` attempt-01 — implementation to Opus 5.5 → returned
- `DEC-004` attempt-01 — review to Neon → NEEDS CHANGES (`253d2c10`)
- `DEC-003` attempt-02 — single authorised repair → `70fd3b9a`
- `DEC-004` attempt-02 — final re-review → APPROVED (`7303c1fb`)

Contact with the owner's authority envelope: one repair pass only, as pre-authorised; no merge; no acceptance inference.

## 9. Next authorised action

1. **Owner** visual playtest on the exact candidate, including the occlusion trade-off at steep angles.
2. **2D Manager** G4 decision after a clean reconciliation with `integration/2d-sim` `4aa74016`.
3. Separate tasks: MG quartet amendment for canopy-height placement; billboard depth-test follow-up; real-GPU timing.
