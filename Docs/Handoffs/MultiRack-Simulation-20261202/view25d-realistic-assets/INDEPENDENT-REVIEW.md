# INDEPENDENT REVIEW — Angled 2.5D Stand View: realistic woodland assets V3

**Final verdict: APPROVED** on code SHA `91ea9a5956a5de3c046fa19f0ddaafe1dd1c9831`
(base `a1f7f7961e8762fd5bf80fb1498359192d1c5f3a`), with **0 blocking, 0 major, 1 minor** (N1, docs-only, corrected).

This document publishes two independent review rounds. Neither reviewer wrote, edited or pushed implementation
source. The first round reviewed the initial candidate and returned NEEDS CHANGES; the second reviewed the exact
repair delta and returned APPROVED.

## Identity

| Item | Value |
|---|---|
| Reviewer route | `antigravity_2 / gemini-4-neon`, `thought_level: high` |
| Separation | Separate provider from the implementer (`claudeAgent / claude-opus-5-5`); fresh read-only child thread per round; no implementation role in either round |
| Round 1 | fresh thread, reviewed `287b10753b113ecbc74f31b2c78dc48a970f0cdd` → **NEEDS CHANGES** (0 blocking / 2 major / 2 minor) |
| Round 2 (delta) | fresh thread, reviewed `91ea9a59` delta `287b1075..91ea9a59` → **APPROVED** (0 blocking / 0 major / 1 minor) |
| Reviewer executed model id | `UNKNOWN` (host returned `executedModel: null`; requested and resolved identity both `antigravity_2 / gemini-4-neon`) |
| Builder | `claudeAgent / claude-opus-5-5`, effort high |
| Coordinator | `opencode-go / deepseek-v4.1-flash`, read-only on production source |
| Publication | This review document and the N1 correction were committed by the coordinator. No production code was touched. |

## Round 1 — findings on `287b1075`

| Id | Severity | Finding | Disposition |
|---|---|---|---|
| F2 | major | Mixed-stand mid-zoom regressed 22.6 → 42.6 ms (p90 49.4) on D3D12 UHD 630 and 360.6 → 911.8 ms on SwiftShader; 52 draw calls; LOD `[0,64,61]` because `lod1Budget = 64` saturated at `pxPerM ≈ 29`. The LOD tuning lever named by dispatch §I was unspent. | Repair round 1; see F2 below |
| F1 | major | Legacy E07 `deadwoodBranches >= 1` judged legitimately procedural-specific (asset snags/logs model their own branches), but the required asset-derived equivalent was incomplete: no post-Execute deadwood assertions in `V12`, and no proof that snag/log primitives extend beyond the stem radius or that fallback species still emit procedural branches. | Closed in `27a9b5e3`; verified in round 2 |
| M1 | minor | `pack-assets.py`: deadwood loop omitted the manifest triangle check; `--check` compared only `provenance.output`. | Closed in `dfdb67ed` |
| M2 | minor | Handoff claimed snags were readable in the deadwood capture while its telemetry recorded `snagPoints: 0` for the target snag. | Closed in `27a9b5e3` (re-framed) |
| F3 | observation | Deferred juvenile / decayed-stump / understorey assets. | Confirmed correct against `contract.js`, `main.js`, `MultiApi.Stand.cs` |
| F4 | observation | Disclosed items (per-viewport code path in legacy E02/E03, `.p0ref` DLL copy, commit author strings). | Confirmed: no tracked contamination outside the fence |

## Round 2 — dispositions on `91ea9a59`

**F2 — resolved as a non-blocking, disclosed trade-off (not waived silently).**
The reviewer re-derived the geometry and the call arithmetic independently:

* `pxPerM = 29.13` at 1920×1080 zoom 3.815, so crowns of radius 2.75–4.5 m project to **160–262 px**.
* The 1280×720 V08 case (zoom 7.451) is `pxPerM = 30.16`, only +3.5 %. The 1920×1080 close-ups are
  `pxPerM = 35.12` (oak+beech) and `45.81` (Sitka).
* Therefore any `lod1EnterPx` high enough to keep zoom 3.815 at all-LOD2 would also strip LOD1 from the 720p V08
  case and both close-ups. The builder's threshold argument holds numerically.
* 3 species × 3 variants = 9 groups; LOD1 = 3 primitives per group (27 batches), LOD2 = 2 per group (18), scene = 7.
  `[0,28,97]` still populates all 9 groups twice → `27 + 18 + 7 = 52` calls, versus 25 all-LOD2 and 19 for R2.
* Matched result: triangles −31.7 % (115 274 → 78 690), D3D12 median 42.6 → **34.3 ms** (p90 39.7, max 41.1), versus
  R2 18.3 ms. On SwiftShader the absolute value rose (911.8 → 979.4 ms) while the V3/R2 ratio improved 2.53× → 1.86×;
  unchanged rows moved 46–48 % between runs, so absolute software numbers are noise-dominated.

Reviewer ruling: **not blocking for this lane**, because removing the split-LOD overhead requires either native-Windows
validation first or an art/architecture trade-off (fewer variants per species or stand-level LOD). Required owner
disclosure accepted and present in the handoff: matched numbers, root cause, and that native-Windows frame times remain
`UNKNOWN`.

**F1 — resolved.** `test-asset-geometry.mjs` §7b proves, across all three asset species, that snag bark vertices reach
1.34 m against a 0.18 m stem radius and fallen-log vertices 0.61 m against a 0.21 m butt radius; asset snags emit
`deadwoodBranches === 0`; a Scots pine (fallback) snag still emits 5 procedural stubs. Driver `V12b` asserts after
Execute: `halos >= 1`, `assetSnags >= 1`, `assetLogs >= 1`, `assetStumps >= compIds`, `deadwoodBranches === 0`,
`webglErrors === 0`, and live `stump-fresh:*`, `snag:*`, `fallen-log:*` meshes — passing at both viewports with 14 live
deadwood meshes. `tests/view25d-slice/` has **0 diff lines** against the base. Recording legacy E07 as superseded is
therefore legitimate and does not weaken it.

**M1 — resolved.** Deadwood triangle check added; `--check` now compares every provenance key except `python`/`zlib`
(12 keys). Re-run by the reviewer: PASS, block unchanged at 3 359 718 bytes / `a6cc013c…`.

**M2 — resolved.** Framing now searches up to three snags within 14 m, samples lower stem points, and penalises hidden
snags. Telemetry: snag `MA-A-0043` with 4/4 stem points unoccluded, log `DW0023` 5/5, 5 stumps, ground ring 6/6,
canopy halo in frame. Handoff wording now matches the telemetry.

**N1 — new, minor, docs-only.** Stale pre-retune values in `IMPLEMENTATION-HANDOFF.md`: `geometry.js` total size and
SHA-256, the transfer figure, and the LOD1 enter/exit and budget text still described the 110/90 px and 64-tree build.
Verified actual values at `91ea9a59`: **3 480 110 bytes**, SHA-256
`3df4650396ac1e13c90ff0165fc99a65e91d7458eff376c83a3c1d8acad2cf91`, LOD1 **160/132 px**, budget **28**. Corrected by
the coordinator in the docs-only commit that follows this review. **No code changed**, so the approved code tree is
unchanged.

## Round 2 — re-confirmed on the repair delta

* Fence: exactly 12 paths, all inside the three authorised roots; vendor byte-identical; LF-only; no BOM; no binaries.
* Transforms at every LOD unchanged (max relative error ≤ 3.27e-5); crown/trunk materials still separate
  (`asset-<sp>-bark` vs alpha-cutout `asset-<sp>-foliage`, `alphaTest 0.45`, `transparent:false`, `depthWrite:true`,
  `DoubleSide`).
* Picking proxies intact and LOD-invariant (48-point grid, 0 diffs across LOD0/1/2); asset cards never pickable.
* Marker and crop-ring alignment untouched; disposal idempotent; `mountGeneration` still prevents stale callbacks from
  resurrecting a disposed scene; GPU resource counts constant across 4 switch cycles.
* Zero simulation-state mutation (deep-frozen `MapFrame`), zero outbound requests, zero WebGL errors.
* Visual regression from the retune: overview byte-identical; Sitka close-up 0.32 % of canvas pixels changed; oak+beech
  close-up 13.5 % changed (outer trees demoted, centre heroes preserved); deadwood capture 4.07 % changed. Perceived
  quality unchanged in all four.

## Checks actually run by the reviewers

Round 1: fence/`git diff`/`numstat`, vendor SHA-256 identity, archive SHA-256, `pack-assets.py --check`, an independent
Python audit of all 36 embedded GLBs and 11 textures, module-graph, all four Node suites, Debug and Release
`dotnet build`, and direct inspection of all four captures plus every evidence JSON/log.

Round 2: fence and commit log, LF/BOM/binary scan, vendor SHA-256, `view25d-slice` 0-diff, `pack-assets.py --check`,
both asset Node suites, both legacy Node suites, module-graph, visual inspection plus a pure-Python pixel diff of all
four PNGs against `prev-287b1075/`, and inspection of perf/telemetry JSON, build logs and the runner log.

## Not run by the reviewers (`NOT TESTED` by them)

* The live Chromium CDP suites (`run-view25d-assets-linux.sh`, `drive-view25d-assets.mjs`, `perf-view25d-assets.mjs`):
  both rounds evaluated the archived, timestamp-verified logs/telemetry/perf JSON and PNGs instead of re-running them.
* `selftest.sh`, Core/save suites, Unity, Windows builds.
* Native Windows Chrome / integrated-GPU profiling — remains `UNKNOWN`; every GPU number is WSL-translated D3D12 or
  SwiftShader software rendering.

## Residual risks carried forward

1. Mid-zoom mixed-stand frame time is ~1.87× R2 on WSL-translated D3D12 (34.3 ms vs 18.3 ms). Cause is draw-call bound
   (52 split-LOD batches). Untested on native Windows.
2. A byte-identical overview and preserved close-ups depend on the current LOD thresholds; future detail increases will
   re-open the same trade-off.
3. Deferred by design: juvenile models, decayed-stump variants, standalone fern/bracken/bramble, and the fallen-log tip
   resting slightly above ground at the existing rest offset.
4. No merge, integration, PR or Unity/Windows validation was performed or is implied by this approval.
