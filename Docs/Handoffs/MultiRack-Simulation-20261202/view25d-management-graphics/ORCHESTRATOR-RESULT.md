# ORCHESTRATOR RESULT — Angled 2.5D management graphics

**Task:** CCF-2D-25D-MARKERS-20261202 (MG-01…MG-13)
**Date:** 2026-12-02
**Orchestrator:** `opencode-go / deepseek-v4.1-flash` (T3 session `a99e03c0`, coordination only, read-only on production source)
**Writer:** `claudeAgent / claude-opus-5-5` (effort high), sole source writer
**Reviewer:** `antigravity / gemini-4-neon` (thought level high), independent Tier 2

## 1. State

| Dimension | State |
|---|---|
| Implementation | **IMPLEMENTED ON TASK BRANCH** |
| Independent review | **REVIEWED — APPROVED** (Repair 1 re-verification, 0 blocker / 0 major / 0 in-scope minor) |
| Integration | **NOT INTEGRATED** — no merge to `integration/2d-sim` or `main` |
| Owner acceptance | **NOT CLAIMED** — owner visual playtest and 2D Manager G4 remain |
| Unity | Not required, not used |
| Dashboard | Publication not attempted from this session — **outstanding operational item** |

## 2. Exact revisions

| Item | SHA |
|---|---|
| Feature base | `cdedf5a284269c65cda4f9e6a0b7983dd2671578` |
| Trunk pulled one-way (`origin/integration/2d-sim`) | `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` |
| Sync merge (Commit 1; parents base + trunk) | `cadeff6aa18e81812a6c1619d46a73af1a6b306c` |
| Management graphics (MG-01…13) | `05c4356a37ae71c0554a6b482d50457741b4a71e` |
| Implementation handoff | `8f89f7f33ed1756930725f107cc5a2b189cab22e` |
| Repair 1 (MG-10, hover, top-left pills) | `b553fb2e85aab4b21df8c5f734c4596ca79cad43` |
| **Final candidate HEAD** | `3cdfea30fcab54da61c8566c62f16a97d53760f2` |
| Round-1 review report | `fc045158ab99c3fe0a1de96ff52939068afd41fd` |
| **Round-2 re-verification report** | `3505ccb1d8a19f6570649d92b88ad8615379ceb0` |
| Protected `origin/main` (untouched) | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Spec quartet (owner approved) | `05f04be6a00bd0839290a06aa3b3d0a54c422d6e` |

Branches (all pushed, none merged):
- `feat/multi-2d-view25d-management-graphics-20261202-v1` — implementation
- `docs/multi-2d-view25d-management-graphics-review-20261202-v1` — round-1 review
- `docs/multi-2d-view25d-management-graphics-review-r2-20261202-v1` — round-2 re-verification
- `docs/multi-2d-view25d-management-graphics-preflight-20261202-v1` — preflight and this report

## 3. Verdict (verbatim)

> **VERDICT: APPROVED**
>
> - **Blockers:** 0
> - **Major findings:** 0 (**Round-1 Finding 1 [MAJOR — MG-10 expired shelter at Year 9] is FIXED**)
> - **Minor findings (in allowlist):** 0 (**Round-1 Findings 3 & 4 [MINOR] are FIXED**)
> - **Pre-existing / out-of-allowlist Minor findings:** 1 (**Round-1 Finding 2** — `tests/view25d-slice/test-species-geometry.mjs:134` legacy pre-MG-01 `cropHalos === 2` assertion; untouched by instruction, escalate to 2D Manager)
> - **Nits / Observations:** 1 (**Round-1 Finding 5** — test-only CSS `filter: grayscale(1)` compositor quirk in `drive-mg.mjs:51`; non-blocking)
>
> Exact candidate `3cdfea30fcab54da61c8566c62f16a97d53760f2` (code commit `b553fb2e85aab4b21df8c5f734c4596ca79cad43`) was independently rebuilt, tested, probed, and visually inspected from a clean read-only checkout. Repair scope is exact, embedded tree asset payload is byte-identical, all three repaired findings are verified **FIXED**, and all regression gates pass (`run-mg-linux.sh` **89/89**, `drive-floating-tutorial.mjs` **82/82**, `run-crop-ring.sh` **5/5** at both viewports, Debug/Release **0W/0E**, `module-graph.mjs` **PASS**). Ready for owner visual playtest and 2D Manager G4 integration decision (Tier 2 does not merge or claim owner acceptance).

Round 1, for the record: **NEEDS CHANGES** — 0 blocker / 1 major / 3 minor / 1 nit on `8f89f7f3` (`fc045158`).

## 4. What shipped

Implemented in the existing Three.js Angled 2.5D Stand View, inside the released allowlist, on top of the one-way full-screen sync:

- **MG-01** gold `#f5d57a` ground halo (0.46 unselected / 1.0 selected) and a screen-facing `C` at the projected footprint; composite `areaId + treeId` identity.
- **MG-02** true 10 m **radius** ground ribbon on flat and slope from the engine centre; clears on deselect/mode change; no JS eligibility.
- **MG-03** engine competitor list as thin ground links with neutral/dotted, pending/dashed, approved/solid rings; no discovery or inferred rank.
- **MG-04** white ground brackets and one clamped species-first hover pill; native picking and drag threshold preserved.
- **MG-05** pending (dashed amber + clock) vs approved (solid pale blue + check) for Fell and Prune, words distinguishing action; no state mutation at approve; executed marks vanish and statements persist across advance/reload.
- **MG-06** optional display-only crown-opacity inspection aid, opaque default, reversible, LOD/fallback aware, no pick or material leak.
- **MG-07** true rack borders and upright 5 m / 10 m scale anchored to the active rack; full-screen framing preserved.
- **MG-08** supplied moisture cells and 2.5 m undergrowth polygons with distinct bramble/bracken patterns and supplied cover; no invented wet zones.
- **MG-09** Spot Clear at the supplied centre and radius (0.564 m standard), full-cell ClearUndergrowth kept distinct, contradicting seedling payload surfaced rather than hidden.
- **MG-10** active vs expired shelter from `isEffective` only; Repair 1 made the expired state readable beside a grown sapling (enlarged ground X, torn tube outside the cone, leaning stake, compact "Expired" badge).
- **MG-11** no colour-only state; symbols, brackets, stroke style and words; "rack" terminology; collision-aware placement with no misattribution.
- **MG-12** offline vendored Three.js, 9-method contract, lazy 2D first load, WebGL fallback, no JS forestry/money/competition/expiry math.
- **MG-13** existing instanced geometry and one reusable hover DOM node; 1,440-tree stand measured against a rebuilt baseline.

Sync merge resolution keeps the trunk full-screen layout, floating controls, `[ 2D Map | 2.5D Stand ]` switcher, floating tutorial and 46% gold ring, with the 2.5D view and asset pipeline intact. Its tree (`77dd5835`) is identical to the independently built sync merge `01cd0fc3`.

## 5. Evidence

### Gates (independent re-verification at `3cdfea30`)

| Gate | Result |
|---|---|
| `.NET SDK` | `8.0.133` via `global.json`; SDK 10 not used |
| Debug build | 0 warnings / 0 errors (`--no-incremental`) |
| Release build | 0 warnings / 0 errors (`--no-incremental`) |
| `module-graph.mjs` | PASS — 31 modules, acyclic, all reachable, 1 script tag |
| MG harness `run-mg-linux.sh` | **89/89** — 39/39 at 1920×1080, 39/39 at 1280×720, unit, server, perf |
| Floating tutorial | 82/82 (both viewports) |
| Crop ring polish | 5/5 per viewport |
| Unit suites | MG 30/30, asset geometry 38/38, asset log orientation 7/7, log orientation PASS |
| Legacy `test-species-geometry.mjs` | FAIL — stale out-of-allowlist assertion, escalated |
| Asset payload | byte-identical `7fbb3c6ef00ca04295e71588ebecc106fff41314178bfc0b452288a53ad07017` |
| Allowlist | exact; 5 repair files + handoff; no protected path |

### Performance (SwiftShader WebGL2 — no real GPU)

1,440 trees, 1920×1080, same fixture/camera, candidate vs independently rebuilt `cadeff6a` baseline:
median `2127.30` vs `2150.90 ms` unselected (`−1.10%`), `2129.90` vs `2133.40 ms` selected (`−0.16%`), `2314.10 ms` with optional reduced crowns (`+8.6%`). Draw calls `+3`/`+11`, one badge-atlas texture, one extra host DOM node. No real-GPU figure exists and none is claimed.

### Screenshots (outside the repo)

- Builder: `/media/jer/Files/CCF/Verification/View25dManagementGraphics-20261202/candidate/` (30 PNGs, `SHA256SUMS-screenshots.txt`)
- Repair 1: `.../repair1/` (32 PNGs, `SHA256SUMS-repair1-screenshots.txt`)
- Round-1 review: `.../review/` (44 PNGs, `SHA256SUMS-review-screenshots.txt`)
- Round-2 re-verification: `.../review-r2/` (48 PNGs, `SHA256SUMS-review-r2.txt`)

## 6. Gate matrix

| Gate | Status |
|---|---|
| G1 cost / launch | Satisfied — Tier 1 during implementation, Tier 2 reviewer, no Tier 3 |
| G2 acceptance | **Open** — owner visual playtest |
| G3 measurement integrity | Satisfied — reviewer rebuilt the baseline and re-ran the harness at the exact candidate |
| G4 integration / canon | **Open** — 2D Manager decision; no merge performed |
| G5 scope / milestone | Unchanged — no product or milestone change |

## 7. Residual risks and escalations

1. **Legacy test and driver maintenance (out of allowlist).** `tests/view25d-slice/test-species-geometry.mjs:134` still expects the retired pre-MG-01 `cropHalos === 2`; `drive-fullscreen-layout.mjs`, `drive-view25d-slice.mjs` and `drive-view25d-assets.mjs` cannot run against the blank start screen; `drive-crop-ring.mjs:465-468` has a `#woodland-preview` timing race. Needs a small separate authorised task.
2. **Real GPU unverified.** All runtime evidence is SwiftShader software rendering. Owner playtest should confirm appearance and frame rate on hardware.
3. **Expired-shelter tube contrast.** At the default azimuth (22°) under translucent neighbour crowns the fallen tube is soft; the X arms, the "Expired" badge and the shape carry the state and were verified in colour and greyscale. Visible clearly from azimuth 200°.
4. **Slope cell-elevation data gap.** Multi-rack lane reads omit `stage4.ground` cell `elevationM` under `CCF_TEST_SYNTHETIC_SLOPE`; mitigated by tree-base plane fitting, but the underlying omission is a separate backend fix.
5. **Post-Lane-E re-sync.** Owner accepted Option B: when Lane E (`fa37f50f`) lands on trunk, this branch needs one follow-up sync and a delta qualification.
6. **Dashboard sync not performed.**

## 8. Launch command (live playtest)

```bash
cd /media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-View25dGraphics-20261202/Tools/MultiRackSitkaP1Lab \
  && dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug \
  && dotnet src/Ui/bin/Debug/net8.0/sitkap1-ui.dll fixtures/derived
```

Open the printed `http://127.0.0.1:<port>/s/<capability>/` URL + `multi`, create a woodland, press **2.5D Stand**, select a tree, mark it Crop, tick competitors, and try **Reduce crown opacity**.

## 9. Routing record

Portable ledger: `/media/jer/Files/CCF/Verification/View25dManagementGraphics-20261202/orchestration/routing-ledger.jsonl`

- `DEC-001` attempt-01 — implementation dispatch to Opus 5.5 → RETURNED → RECONCILED
- `DEC-002` attempt-01 — review dispatch to Neon → NEEDS CHANGES (`fc045158`)
- `DEC-001` attempt-02 — bounded repair to the sole writer (`b553fb2e`)
- `DEC-002` attempt-02 — focused re-verification → APPROVED (`3505ccb1`)

No dispatch succeeded without a write-ahead record and an observed receipt; no implemented capability was inferred from a prepared packet.

## 10. Next authorised action

1. **Owner** runs the visual playtest against the approved direction (Crop A, Links A, optional crown transparency).
2. **2D Manager** decides G4 integration after the owner test, and schedules the post-Lane-E re-sync.
3. **Any repair** returns to the sole writer with a new candidate and one focused independent recheck.
4. Legacy test/driver maintenance and the slope data gap are separate authorised tasks; they do not block this candidate.

Stop conditions: no merge, no acceptance, no scope expansion, no protected-path edits.
