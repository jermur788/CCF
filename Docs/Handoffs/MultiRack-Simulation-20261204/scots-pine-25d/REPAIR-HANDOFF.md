# REPAIR HANDOFF — Scots pine 2.5D plug-in (Repair 1)

| Field | Value |
|---|---|
| Task | `mrk-multi-2d-scots-pine-25d-v1`, repair of the independent review (NEEDS CHANGES, 18 PASS / 3 FAIL / 4 NOT TESTED) |
| Review | `INDEPENDENT-REVIEW.md` on `review/multi-2d-scots-pine-25d-v1`, review HEAD `7484156b` (codex/gpt-6.2-sol/medium) |
| Worker | claudeAgent / claude-opus-5-5 / high (original author; this is not a self-review) |
| Branch | `feat/multi-2d-scots-pine-25d-v1` (local only, not pushed) |
| Worktree | `/home/jer/.t3/worktrees/CCF-Primary/t3-234425c2-36966ec0deb3d185` |
| Repair base | `069f951ae0c183aa719b633dfa877c404b2fcff5` (reviewed candidate) |
| Repair code commit | `83257563911474f0890f3f76fbba2e6b0bc7ab02` |
| HEAD | the docs commit that adds this file (child of `83257563`; the exact SHA is in the final report) |

The approved pine geometry, textures and reference dimensions are unchanged. The PINE generated block is byte-identical
(`da4c3138…5892`), and so are V2 + GROUND (`27f56629…dfbf00`, equal to base `610d9296`).

## Finding 1 (High): opaque pine bark could miss the pick list

**Cause.** Click (`hitTestClientPoint`) and hover (`treePickAt`) raycast only `pickableTreeMeshes`, which held only the
procedural proxies. The Pass 3 branches reach beyond the procedural pine crown proxy.

**Fix** (`geometry.js`, `createAssetTreeLayer` + `buildStandScene`):
- The Scots pine **bark** batches join `pickableTreeMeshes`: `Trunk/scots-pine-bark`, `Trunk/scots-pine-bark-upper` and
  `Crown/scots-pine-bark-upper`, which is 3 primitives × 3 LODs per art variant. The alpha-tested foliage cards are never
  pick targets.
- Each batch uses the existing hit contract: `userData.hitKind = 'tree'`, `userData.lookup[hit.instanceId]` gives the
  same frozen pick record as the proxies.
- Each bucket owns one `lookup` array shared by its bark meshes. `writeBuckets` rewrites it together with the instance
  matrices on every LOD change (uniform or budget-mixed).
- `InstancedMesh.raycast` caches the instance bounding sphere, so `writeBuckets` resets `boundingSphere`/`boundingBox`
  after rewriting.
- The procedural proxies remain invisible, shadowless and batched. There are no per-tree geometry or material copies;
  the pick batches *are* the existing render batches.
- The V2 species are unchanged: their bark batches are not added (`PICKABLE_ASSET_BARK_SPECIES = {scots-pine}`). The
  parity script shows identical V2 pick lists against base.
- `stats()` gains a `bySpecies` field (`trees`, `drawnBatches`, `pickBatches`, `variants`) for diagnostics and the Edge
  driver.

**New test U04, `tests/view25d-slice/test-scots-pine-picking.mjs`** (13 assertions; deterministic Node, vendored
Three r180 `Raycaster`):
- The review's single ray (origin `[30,52,0]` through `[27.7,12.85,-30]`, one pine at reference dims, LOD0):
  - hits `asset-tree:scots-pine:mature:lod0:p2:Crown/scots-pine-bark-upper` at `[27.731, 13.377, -29.596]`;
  - still misses both proxies, so the defect is reproduced on the proxy-only list;
  - now resolves to `MA-P-0001` through `pickableTreeMeshes`.
- The review's grid (x 26.5…33.5, y 10…22, step 0.05 m): **1,671 opaque-bark rays, 0 unresolved**. The proxy-only list
  would miss 258.
- Every seed × LOD 0/1/2 × two camera positions (0.2 m grid): 0 unresolved.
- A trunk ray at 1.3 m resolves; an empty-space ray (18 m from the stem) hits nothing.
- The pick list gains exactly 27 pine bark batches, with no foliage and no V2 asset batch.
- Lookup alignment (`lookup[i]` ↔ instance matrix `i`) holds for LOD 0/1/2/0 and a budget-mixed split `[48,21,0]`.
- A ray on a budget-demoted LOD1 pine resolves, which covers the bounding-sphere reset.
- Adapter source check: hover and click both call `raycaster.intersectObjects(currentBuild.pickableTreeMeshes, false)`
  and resolve `lookup[hit.instanceId]`.

## Finding 2 (Medium): procedural pine on cold mount and pine-only failures, shared readiness

**Fix** (`geometry.js` `createAssetPrimitives` / `buildStandScene`, plus two small `adapter.js` changes):
- **Two readiness groups.**
  - **CORE** = V2 tree + ground textures. Its `ready` / `failed` / `error` semantics are unchanged, so V2 species and the
    ground keep their existing procedural fallback until CORE is ready, and a CORE failure behaves as before.
  - **PINE** = the six pine textures, tracked as `pineState`: `pending | ready | failed | unavailable`. `unavailable` means
    the payload decode failed.
  - Each group loads with its own `Promise.all`. A failure in one never marks the other failed.
  - New API: `settled` (all groups finished), `pineState`, and `speciesReady(id)` (pine → `pineState === 'ready'`,
    V2 → CORE ready).
- **Pine is never drawn procedurally.** In `buildStandScene`, pine uses the asset path only when `speciesReady('scots-pine')`.
  Otherwise (pending, failed or unavailable) a standing pine is **hidden**:
  - it keeps its invisible procedural pick proxies, so it stays selectable;
  - it has no visible crown or trunk, no contact shadow and no overlay occluder;
  - the species summary reports `renderPath: 'hidden'`, `crownBuilder/trunkBuilder: null` and `assetState: <pineState>`.
  - Species without supplied assets (birch, alder, unknown) keep the generic procedural fallback.
- **Readiness promise and adapter.**
  - `whenReady` resolves once **both** groups settle: true if either became ready, false only if both failed or after
    disposal.
  - The adapter subscribes until `settled` (previously it skipped subscribing when CORE was already ready), so it rebuilds
    once.
  - The scene key now includes `pine-<state>`, so the settle rebuild happens even when only pine changed.
- Diagnostics: `assets.diagnostics().pine` now carries `state` and `error`, which records texture or payload errors for
  pine only. `failedAssetPrimitives` gains `settled`, `pineState: 'unavailable'`, `hasSpecies`/`speciesReady` → false.

**New test U05, `tests/view25d-slice/test-scots-pine-readiness.mjs`** (17 assertions; mock `document` + `Image`, and a
fresh `geometry.js?case=…` module instance per case, because the image and payload caches are module state):
- **A. Valid cold mount, images held pending.**
  - Starts `ready=false`, `settled=false`, `pineState=pending`.
  - V2 species are procedural, as before.
  - Pine draws no procedural crown or trunk and no asset batch (`hidden`, `pending`), and all 6 pines keep their proxies.
  - After release, one `whenReady` (true) settles everything, and the rebuild draws V2 and pine from assets (12 visible
    pine asset batches).
  - V2 (11), ground (6) and pine (6) textures are attached.
- **B. Pine JPEG decode failure.**
  - `whenReady` is true; CORE is `ready`, not `failed`, with `error === null`.
  - `pineState=failed`, with "embedded texture scots-pine-bark failed to decode" recorded for pine only.
  - V2 and ground render from assets.
  - Pine is hidden (`failed`), with no procedural cone and proxies kept.
- **C. Pine payload `atob` failure** (injected only for the pine blob, whose length is derived from
  `pine-provenance.json`):
  - V2 and ground are ready and `hasSpecies('scots-pine')` is false.
  - The error is recorded in pine diagnostics ("pine payload decode failed: injected pine blob failure").
  - Pine is hidden (`unavailable`) with proxies kept.
- **D. The reverse: V2/ground textures fail, pine textures load.**
  - CORE is `failed`, as before, and V2 is procedural, as before.
  - Pine draws from its supplied assets.
- Downy birch keeps its procedural silhouette.

## Finding 3 (Medium): the Edge follow-up could pass with procedural pine

**Fix** (`tests/view25d-slice/drive-view25d-slice.mjs`):
- New `waitPineAssetsReady()` waits until the pine group has left `pending` **and** the settle rebuild ran. It then fails
  fast with the recorded state if pine is not `ready`, or if the pine species `renderPath` is not `asset`.
- New `pineAssetState()` reads the live adapter: pine group state and error, textures decoded, the pine species summary,
  standing count, layer `bySpecies['scots-pine']` (trees, visible drawn batches, pick batches) and the procedural pine
  crown mesh count.
- **E08** now waits for pine readiness on the Scots pine + Sitka preset. It passes only if the pine `renderPath === 'asset'`
  and `crownBuilder === 'asset:scots-pine:Crown'`, alongside the birch/alder fallback counts.
- **New pine phase**, run inside E08 on the pine preset before moving to the Wet Valley preset:
  - **E10 asset path:** renderPath/crown/trunk builders; every standing pine on the asset path; visible
    `asset-tree:scots-pine` batches > 0; 0 procedural pine crown batches; pine textures decoded; 3 art variants when at
    least 12 pines.
  - **E11 picking:** a real CDP click on a supplied-asset pine crown selects it in the inspector, and the pine bark pick
    batches are > 0.
  - **E12 visuals and frame time:** the pine is framed at forced LOD 0/1/2, with `benchmarkFrames` telemetry, triangles
    strictly LOD0 > LOD1 > LOD2, and 0 WebGL errors. With `--save-screenshots 1` it saves `scots-pine-lod{0,1,2}-closeup`
    and `scots-pine-sitka-overview` PNGs.
  - **E13 leak:** a 4-azimuth orbit plus three 2D ↔ 2.5D toggles. WebGL geometry/texture counters must stay constant, and
    pine must be `asset` after every remount.
  - **E14:** pine stays on the asset path with no procedural pine crown batch after the remounts.
- U04 and U05 are wired into `run-view25d-slice-edge.sh` after U03. U03 is unchanged.
- **Driver NOT RUN** (no Windows Edge or Windows node on this Linux host). Its logic is inspectable and `node --check` passes.

## Evidence-script note: `v2-parity-cmp.mjs`

- The selection is now `{ kind: 'tree', areaId: 'MA-C', id: 'MA-C-0002' }`, the renderer's shape.
- A new assertion proves selection is exercised: the focal selection shade is on `MA-C-0002` in both builds.
- It also compares the tree pick list.
- Re-run against base `610d9296`:
  - no-pine stand: 121 drawn objects identical, 21 asset records identical, counts, species summaries and management
    diagnostics identical, tree pick list identical (31 meshes, same lookups), selection exercised;
  - pine stand: 21 V2 records identical, 29 non-pine pick batches identical, 119 non-pine objects identical, non-pine
    summaries and V2 material names/order identical.
  - These match the reviewer's corrected-selection counts (121 / 119).

## Mutation checks (temp copies outside the repository, then deleted)

| Mutant | Caught by |
|---|---|
| pine bark batches not added to the pick list | U04 (review ray unresolved) |
| bounding-sphere reset removed | U04 (LOD1/LOD2 grids: 0 bark rays resolved against stale bounds) |
| bucket lookup not reset per LOD write | U04 (lookup length ≠ instance count) |
| foliage batches pickable too | U04 (review ray first hit is not the bark batch) |
| pending/failed pine drawn procedurally | U05 A |
| pine texture failure also fails CORE | U05 B |
| pine gated on CORE readiness | U05 D (added after this mutant first survived) |
| **pre-repair candidate `069f951a` geometry.js** | U04 fails (review ray), U05 fails (no pending state) |

## Verification (exact commands at `83257563`, from the worktree root)

| # | Command | Result |
|---|---|---|
| 1 | `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS**: 0 Warning(s), 0 Error(s) |
| 2 | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **PASS**: 31 modules, acyclic, 1 module script tag (no new module) |
| 3 | `node Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-species-geometry.mjs` (U01) | **PASS**: 31 assertions |
| 4 | `node Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-log-orientation.mjs` (U02) | **PASS** |
| 5 | `node Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-assets.mjs` (U03) | **PASS**: 30 assertions |
| 6 | `node Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-picking.mjs` (U04, new) | **PASS**: 13 assertions (about 15 s) |
| 7 | `node Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-readiness.mjs` (U05, new) | **PASS**: 17 assertions |
| 8 | `python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-pine.py --check --exports /media/jer/ZX20/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202` | **PASS**: block and provenance reproducible; block sha256 `da4c3138…5892` unchanged |
| 9 | `python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-assets.py --zip /home/jer/Downloads/CCF_Woodland_Asset_Pack_V2.zip --check` | **PASS**: V2 block `a6cc013c…84b0` unchanged |
| 10 | `git diff --check 610d9296 HEAD` | **PASS**: clean |
| 11 | `git diff --name-only 610d9296 HEAD`; `git status --porcelain=v1` | **PASS**: only the three writable roots; clean tree; no `__pycache__` |
| 12 | V2+GROUND / PINE region hashes vs base and `069f951a` | **PASS**: `27f56629…` = base; PINE `da4c3138…` = `069f951a` |
| 13 | `node --check …/drive-view25d-slice.mjs`; `bash -n …/run-view25d-slice-edge.sh` | **PASS**: syntax only |
| 14 | Release host on a scratch fixture; GET `/s/<cap>/multi/map/view25d/{geometry,adapter}.js` | **PASS**: HTTP 200, both byte-identical to the working files (13,114,979 / 63,285 bytes); SIGINT exit 0; stderr empty |

## Files changed in the repair (`git diff --stat 069f951a 83257563`)

`view25d/geometry.js` (runtime only; generated blocks untouched), `view25d/adapter.js` (scene key + settle subscription),
`tests/view25d-slice/drive-view25d-slice.mjs`, `run-view25d-slice-edge.sh`, new `test-scots-pine-picking.mjs`, new
`test-scots-pine-readiness.mjs`, and `Docs/…/scots-pine-25d/v2-parity-cmp.mjs`, plus this file. Nothing was changed in
Core, build, Assets, Packages, ProjectSettings, Docs/Project, the csproj, routes, C# or any other `src/Ui/multi` module.
No new served module.

## Remaining NOT TESTED

- The Edge/CDP driver (including the new E08/E10–E14), browser picking, and actual WebGL appearance of the two-tone bark,
  tint, foliage normal map and selection.
- Browser decode of the embedded JPEG/PNG data URIs. The Node mocks prove attachment, separation and failure handling
  only.
- Pine FPS/frame time per LOD, and GPU memory retention over orbit and view toggles. The driver now has the pine cases,
  but they were not run.

## Residual risks

- **Hidden pine on failure.** If pine textures fail in a real browser, or its payload is corrupt, standing pines are
  invisible (still pickable through proxies, marks still drawn). This is a deliberate trade-off for "never the procedural
  cone". It is visible in diagnostics (`renderPath: 'hidden'`, `assetState`). During a normal cold mount pine is hidden
  only until its textures decode, while V2 shows procedural silhouettes for the same interval (existing behaviour).
- **Pick cost.** Pine bark batches add triangle-level raycasts. Each instance is first culled by its bounding sphere,
  and in Node a ray against one pine takes about 0.3 ms. Pick latency on large pine stands in the browser is not
  measured: E05's < 50 ms gate covers the mixed sitka/oak/beech stand, and the pine phase records no pick timing.
- **V2 pick coverage** was not changed (out of scope). If V2 art also extends beyond its proxies, the same mechanism
  could be enabled by adding a species to `PICKABLE_ASSET_BARK_SPECIES`.
- Unchanged from the builder handoff: pine foliage tips can rise above the 0.5 m overhead-mark clearance; module and
  GPU cost; visual fidelity under Lambert lighting; the workshop status text still reads pending final sign-off.

## Assessment

Ready for an independent delta re-review of findings 1–3: **yes**. Browser verification remains outstanding.
