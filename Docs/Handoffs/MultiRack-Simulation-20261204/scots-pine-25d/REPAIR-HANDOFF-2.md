# REPAIR HANDOFF 2 — Scots pine 2.5D plug-in (final bounded repair)

| Field | Value |
|---|---|
| Task | `mrk-multi-2d-scots-pine-25d-v1`, repair of the R2 re-review (NEEDS CHANGES, 19 PASS / 2 FAIL / 6 NOT TESTED) |
| Review | `INDEPENDENT-REVIEW-R2.md` on `review/multi-2d-scots-pine-25d-v1-r2` (codex/gpt-6.2-sol/medium) |
| Worker | claudeAgent / claude-opus-5-5 / high (original author; not a self-review) |
| Branch | `feat/multi-2d-scots-pine-25d-v1` (local only, not pushed) |
| Worktree | `/home/jer/.t3/worktrees/CCF-Primary/t3-234425c2-36966ec0deb3d185` |
| Repair base | `82391bbb5d6f593d60af7373ff228cdf1b791874` |
| Repair 2 code commit | `b237db679bc1dafe6c663468fb492a5847bb5254` |
| HEAD | the docs commit that adds this file (child of `b237db67`; the exact SHA is in the final report) |

The pine geometry, textures, PINE block (`da4c3138…5892`, identical to `82391bbb`) and reference dimensions are
unchanged. The V2 ASSET and GROUND blocks are byte-identical to base `610d9296`.

## R2 finding 1 (Medium): pending pine delayed the automatic V2 + ground rebuild

**Cause.** The adapter subscribed only to `whenReady`, which waits for both texture groups. When CORE was ready but pine
was still pending, nothing rebuilt the scene until pine settled or a new frame arrived.

**Fix.**
- `geometry.js` (`createAssetPrimitives`) exposes `whenCoreReady` and `whenPineReady`, which settle independently. Each
  resolves true when its group's textures are attached and false on failure or disposal; neither ever rejects.
  `whenReady` and `settled` are kept for diagnostics. The failed-payload stub resolves both to false. The Node/no-Image
  path is unchanged: both groups are ready synchronously and the adapter takes the "already settled" branch.
- `adapter.js` (mount) subscribes to each group:
  - **CORE ready** rebuilds from the latest frame, so V2 trees and the ground switch to supplied assets while pine is
    still pending.
  - **A CORE failure** keeps the existing procedural fallback, with no rebuild, as before.
  - **Pine settling** (ready, failed or unavailable) triggers its own later rebuild, which draws pine from assets or
    keeps it hidden with the recorded state.
  - Both callbacks keep the mount-generation / mounted / same-primitives guard (`mountLive()`), and a rebuild happens
    only when the scene key changes, so there is no loop.
  - `readyAfterMountMs` is set once every group has settled and at least one drew from supplied assets.
  - Asset objects without per-group signals fall back to the single `whenReady` subscription.
- Stale comment corrected (`geometry.js`, pine payload decode): a pine payload failure makes pine `unavailable`, and
  standing pines are hidden with their invisible pick proxies, never drawn procedurally.

**New test U06, `tests/view25d-slice/test-scots-pine-adapter-readiness.mjs`** (14 assertions). It mounts the real
`adapter.js`, with a module load hook that swaps `WebGLRenderer` for a fake renderer and gives each case a fresh
`geometry.js`. A mock `Image` parks completions per group: 17 CORE, 6 pine. **No `render()` or camera command is issued
between releases.** Adapted from R2 reproduction E.
- **staggered:**
  - Cold: V2 is procedural, the ground mesh map is `forest-floor`, pine is hidden, and there is no procedural pine crown.
  - Release CORE only: V2 is `asset`, the actual ground mesh map is `asset:forest-floor`, pine is still `pending`/hidden,
    `assetRebuilds = 1`, and `readyAfterMountMs` is still null.
  - Release pine: pine is `asset` (4 visible batches), `assetRebuilds = 2`, and `readyAfterMountMs` is set.
- **pine-first:** pine switches on its own while V2 and the ground stay procedural; CORE then switches them.
- **jpeg-fail:** CORE switches first; the pine JPEG failure then rebuilds, pine stays hidden with "embedded texture
  scots-pine-bark failed to decode", and V2/ground are unaffected.
- **atob-fail:** pine is unavailable from the first frame (no pine image loads), and CORE alone switches V2 and ground.
- **v2-fail:** a CORE failure keeps V2 and ground procedural with no rebuild, as before; pine then switches on its own.
- **unmounted:** completions after `destroy()` cause no rebuild or render.
- **remount:** the same adapter is destroyed and remounted while images are pending. CORE then pine give exactly 1 and 2
  rebuilds, because stale old-mount callbacks are dropped.

## R2 finding 2 (Medium): the Edge driver kept collecting pine evidence after a failed precondition

**Fix** (`tests/view25d-slice/drive-view25d-slice.mjs`):
- New `pineGateProblems(st)` holds the **hard preconditions**:
  - pine group `ready` and all pine textures decoded;
  - pine `renderPath === 'asset'`, with `asset:scots-pine:Crown` and `asset:scots-pine:Trunk` builders;
  - standing pines > 0, and every standing pine in the asset layer;
  - **visible pine asset batches > 0**;
  - **zero drawn procedural pine crown meshes**.
- `waitPineAssetsReady` throws if any precondition fails. It runs on the first pine mount **and after every remount**
  (E13 cycles).
- `runPinePhase`: a failed E10 is logged as FAIL and then **throws**, so E11–E14 never run.
- In the E08 loop, a failed precondition is recorded as a FAIL and E10–E14 are skipped. An aborted pine phase is caught
  and recorded as a FAIL, and the run continues with the Wet Valley preset. E08 itself now requires the hard
  precondition (`pineGatePassed`).
- **E13 claim matches its samples.** Memory is sampled:
  - once as a **baseline before any orbit**;
  - **after each 4-azimuth orbit while still in 2.5D**;
  - **after each 2D → 2.5D remount**, after the hard precondition.

  Every sample must equal the baseline, with pine on the asset path, so the "orbit + 3 view toggles" claim is backed by
  1 + 3 + 3 samples.
- E14 uses the same precondition list.

**New test U07, `tests/view25d-slice/test-scots-pine-driver-guard.mjs`** (10 assertions). It evaluates the real driver
helper source (`check`, `waitPineAssetsReady`, `pineGateProblems`, `pineAssetState`, `runPinePhase`) in a `vm` context
with mocked CDP calls and mocked live diagnostics. Adapted from R2 probe G.
- The gate rejects: failed pine (with its error); pending pine or no settle rebuild (keeps waiting); **the R2 mock** (asset
  summary, 0 visible batches, 1 procedural crown); hidden pine; a pine missing from the asset layer; undecoded textures.
- `runPinePhase` on the R2 mock aborts at the gate with **no camera command, click, screenshot, LOD forcing or orbit**.
- A failed E10 (WebGL errors) logs FAIL and throws before E11.
- Invisible pine after the second remount aborts the phase: E13 is never logged and no leak samples are kept.
- A valid stand runs E10, E12, E13, E14 (E11 fails only because the mock has no clickable crown). E13 records 7 samples:
  baseline, 3 post-orbit, 3 post-remount. There are 12 orbit calls and 3 remounts.
- A geometry-counter change during orbit fails E13 at "cycle 0 after orbit".

## Mutation and regression evidence (temp copies outside the repo, then deleted)

| Case | Caught by |
|---|---|
| `82391bbb` adapter + geometry (pre-repair-2) | U06 (staggered: V2 stays procedural after CORE release) |
| `82391bbb` driver | U07 (no hard gate function) |
| CORE subscription removed (CORE waits for pine) | U06 staggered |
| pine-settle rebuild removed | U06 staggered (pine 0 batches) |
| pine callback without the mount guard | U06 remount (rebuilds = 3) |
| readiness gate weakened to the old renderPath-only check | U07 |
| E10 failure no longer throws | U07 |
| remount precondition removed | U07 |
| post-orbit E13 sample removed | U07 |
| CORE callback without the mount guard | **equivalent**: `destroy()` disposes the old assets, so their CORE promise resolves false and never rebuilds; the pine callback, which rebuilds regardless, is the one the guard protects |

## Verification (exact commands at `b237db67`, from the worktree root)

| # | Command | Result |
|---|---|---|
| 1 | `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS**: 0 Warning(s), 0 Error(s) |
| 2 | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **PASS**: 31 modules, acyclic, 1 module script tag |
| 3 | `node Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-species-geometry.mjs` (U01) | **PASS**: 31 assertions |
| 4 | `node …/test-log-orientation.mjs` (U02) | **PASS** |
| 5 | `node …/test-scots-pine-assets.mjs` (U03) | **PASS**: 30 assertions |
| 6 | `node …/test-scots-pine-picking.mjs` (U04) | **PASS**: 13 assertions |
| 7 | `node …/test-scots-pine-readiness.mjs` (U05) | **PASS**: 17 assertions |
| 8 | `node …/test-scots-pine-adapter-readiness.mjs` (U06, new) | **PASS**: 14 assertions |
| 9 | `node …/test-scots-pine-driver-guard.mjs` (U07, new) | **PASS**: 10 assertions |
| 10 | `python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-pine.py --check --exports /media/jer/ZX20/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202` | **PASS** (exit 0) |
| 11 | `python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-assets.py --zip /home/jer/Downloads/CCF_Woodland_Asset_Pack_V2.zip --check` | **PASS** (exit 0) |
| 12 | `git diff --check 610d9296 HEAD` | **PASS**: clean |
| 13 | Exact marker blocks (R2 method A): ASSET and GROUND vs `610d9296`, PINE vs `82391bbb` | **PASS**: all byte-identical |
| 14 | `node --check …/drive-view25d-slice.mjs`; `bash -n …/run-view25d-slice-edge.sh` (U01–U07 wired) | **PASS**: syntax only |
| 15 | Diff scope: `git diff --name-only 610d9296 HEAD`; `git status --porcelain=v1` | **PASS**: only the three writable roots; clean; no `__pycache__` |
| 16 | Release host on a scratch fixture, GET `geometry.js` + `adapter.js` | **PASS**: HTTP 200, byte-identical (13,115,577 / 64,767 bytes); SIGINT exit 0; stderr empty |

## Files changed in repair 2

- `view25d/geometry.js`: two readiness promises on the asset API and the stub, plus a comment fix. The generated blocks
  are untouched.
- `view25d/adapter.js`: per-group readiness subscriptions at mount.
- `tests/view25d-slice/drive-view25d-slice.mjs`: hard gate, E10 abort, E08 gate, E13 sampling, header.
- `tests/view25d-slice/run-view25d-slice-edge.sh`: U06 and U07 wired.
- New: `test-scots-pine-adapter-readiness.mjs`, `test-scots-pine-driver-guard.mjs`, and this file.

Nothing changed in Core, build, Assets, Packages, ProjectSettings, Docs/Project, the csproj, routes, C#, any other
`src/Ui/multi` module, or either review worktree or branch. No new served module.

## Remaining NOT TESTED

- The Edge/CDP run of `run-view25d-slice-edge.sh`, including E08 and E10–E14 under the new hard gate: Windows Node/Edge
  is not available on this host.
- Browser decode of the real embedded JPEG/PNG data URIs. The mock `Image` covers ordering, isolation and failure only.
- Pine frame time per LOD, browser pick latency on a large pine stand, and GPU residency across orbit and view toggles.
- WebGL appearance: two-tone bark, COLOR_0 tint, foliage normal map under Lambert, selection, and marks near the
  21.0 m crown tips.

## Residual risks (unchanged unless noted)

- **New:** each readiness group may now cause one rebuild, so a cold mount can rebuild twice instead of once (one per
  settled group). Each rebuild only rewrites the scene when the key changed. Its cost on a large stand is not measured
  in a browser.
- Hidden-pine trade-off on a real pine texture or payload failure: pines stay pickable, and marks can float over a
  hidden tree.
- Foliage tips can reach the 0.5 m overhead-mark clearance.
- Module and GPU cost.
- The workshop status text still reads pending final sign-off.
