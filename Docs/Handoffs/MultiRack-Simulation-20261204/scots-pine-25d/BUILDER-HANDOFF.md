# BUILDER HANDOFF — Scots pine 2.5D stand-view plug-in

| Field | Value |
|---|---|
| Task | `mrk-multi-2d-scots-pine-25d-v1`: wire the approved Pass 3 Scots pine into the 2.5D stand view |
| Worker | claudeAgent / claude-opus-5-5 / high (T3 implementation sub-agent) |
| Role | Sole implementation builder (no merge, push, review branch or ledger write) |
| Branch | `feat/multi-2d-scots-pine-25d-v1` (local only, not pushed) |
| Base | `610d9296f3b1d4fa39750d4bd8776a3fe650557d` (`origin/integration/2d-sim`, "Combine UI Controls & Forest Floor Assets (R5C Approved)") |
| Implementation commit | `70cb5a61d85251fa41c58bd08276bc9c18ba80bc` |
| HEAD | the docs commit that adds this file (child of `70cb5a61`; the exact SHA is in the final report) |
| Actual worktree path | `/home/jer/.t3/worktrees/CCF-Primary/t3-234425c2-36966ec0deb3d185` (T3 isolated checkout; **not** the brief's `/media/jer/Files/CCF/Operations/CCF-Multi-2D-ScotsPine25d-20261204`) |
| P0 reference | `Tools/MultiRackSitkaP1Lab/.p0ref/` copied from the orchestration `p0ref/`; `SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (git-ignored, not committed) |

## What changed

1. **`view25d/assets/pack-pine.py`** (new): a stdlib-only offline converter that imports the `pack-assets.py` helpers by
   path, like `pack-ground.py`.
   - Pins the nine Pass 3 GLBs and six 1k textures by SHA-256.
   - Cross-checks the manifest reference dimensions and the per-file hashes and triangle counts.
   - Allows only `KHR_materials_specular`. Rejects other extensions, `extensionsRequired`, node transforms/children and
     non-triangle modes.
   - Parses `Trunk`/`Crown` with POSITION/NORMAL/TEXCOORD_0/COLOR_0 and quantises/de-duplicates exactly like V2. COLOR_0
     is uint16 like the UVs.
   - Maps materials to shared texture keys, embeds each texture once byte-for-byte (JPEG stays JPEG), and checks that the
     standalone 1k files match the GLB-embedded images.
   - Appends a separate `GENERATED PINE PAYLOAD` block (`PINE_PAYLOAD_META`, `PINE_PAYLOAD_BLOB_BASE64`,
     `PINE_PAYLOAD_TEXTURES`) after the V2 and GROUND blocks, and writes `pine-provenance.json`.
   - `--check` writes nothing and proves the block and provenance reproduce.
2. **`view25d/geometry.js`** (runtime; only the files allowed by the brief):
   - `ASSET_SPECIES` gains `'scots-pine'`; a private `V2_ASSET_SPECIES` keeps the V2 material loop unchanged.
   - `decodeAssetPayload()` now delegates to a shared `decodeModelPayload()` with identical output for V2 (plus
     `color: null`). The new `decodePinePayload()` decodes the pine block once per page, independently of V2.
   - `createAssetPrimitives()`:
     - creates the six pine textures;
     - builds three pine materials once per mount: lower bark, ONE upper-bark material shared by the upper trunk and crown
       branches, and foliage, all with `vertexColors` for the COLOR_0 tint and the GLB normal scales;
     - resolves bark through `materialFor` by texture key (V2 keys map to the same per-species bark objects as before);
     - merges the pine models and adds a `color` attribute for pine geometry;
     - exposes `species`/`hasSpecies()`;
     - adds pine to diagnostics and disposes everything exactly once.
   - Image lookups (`loadAssetImage`, the new `embeddedTextureMeta`) search the V2, pine and ground tables.
   - `buildStandScene()`:
     - `usesAssets` also requires `assets.hasSpecies()`;
     - deadwood uses a new `usesDeadwoodAsset(species, kind)`, so pine stumps/snags/logs stay procedural (no pine
       deadwood assets exist);
     - pine picks its seed with `visualHash(treeId) % 3`, while V2 keeps `variant % 3`;
     - the species-summary `assetBarkMeanHex`/`assetFoliageMeanHex` reads are null-safe;
     - `assetVariantsUsed` reports the asset variants actually drawn (identical for V2).
   - `createAssetTreeLayer`, `assetTreeTransforms`, the LOD rules/budgets, pick proxies, the MapRenderer exports and
     `adapter.js` are untouched.
3. **`view25d/assets/README.md`**: adds a Scots pine section. **`pine-provenance.json`**: generated provenance.
4. **Tests**:
   - New `tests/view25d-slice/test-scots-pine-assets.mjs` (30 assertions), wired as **U03** in
     `run-view25d-slice-edge.sh`.
   - `test-species-geometry.mjs`: stale `cropHalos === 2` corrected to `1` with a comment (see below).

## Files changed (`git diff --stat 610d9296 HEAD`)

```
Docs/Handoffs/MultiRack-Simulation-20261204/scots-pine-25d/BUILDER-HANDOFF.md        (new, this file)
Docs/Handoffs/MultiRack-Simulation-20261204/scots-pine-25d/PINE-INTEGRATION-NOTES.md (new)
Docs/Handoffs/MultiRack-Simulation-20261204/scots-pine-25d/v2-parity-cmp.mjs        (new, disposable evidence script)
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/README.md                 |   22 +
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-pine.py              |  428 ++++++
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pine-provenance.json      |  379 +++++
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js                      | 1575 +++++- (1415 lines = generated PINE block)
Tools/MultiRackSitkaP1Lab/tests/view25d-slice/run-view25d-slice-edge.sh             |    5 +-
Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-assets.mjs            |  277 ++++
Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-species-geometry.mjs             |    4 +-
```

## Player-facing result

In the angled 2.5D stand view, standing Scots pines are drawn from the approved Pass 3 model instead of the generic
procedural cone:
- dark plated grey-brown lower trunk;
- warm flaky orange upper trunk and limbs (one shared material);
- an irregular, tabular needle canopy.

All three seeds appear across a stand, with independent trunk and crown scaling from the engine's height, DBH, crown base
and crown radius. Picking, hover, selection shading, crown opacity (MG-06) and LOD switching behave as for the other asset
species. Pine stumps, snags and logs look as before (procedural). Sitka spruce, sessile oak and European beech are
unchanged. **Not seen in a browser by this worker** (see remaining gates).

## Simulation / save impact

None. Presentation only. No Core, engine, save, route, csproj or C# change.

## Assets added / modified

No binary files in the repository. Added: the generated PINE block inside `geometry.js` (5,734,231 bytes, sha256
`da4c31385bdff2693da78bea8b645a61f4b82dd266747a525bfe72af409a5892`; blob 1,378,200 bytes; textures 2,892,889 bytes raw)
and `pine-provenance.json`. `geometry.js` grows from 7.37 MB to 13.11 MB (served as one module; checked by HTTP below).
The V2 ASSET and GROUND blocks are byte-identical: the sha256 of the region from the V2 BEGIN marker to the PINE BEGIN
marker equals the base file's tail, `27f56629…dfbf00` in both.

## Frozen anchors / forbidden paths

Unchanged. Every path in `git diff --name-only 610d9296 HEAD` is under the three writable roots (checked by script:
"no out-of-bounds paths"). Nothing was changed under `src/Core/**`, `build/**`, `Assets/**`, `Packages/**`,
`ProjectSettings/**` or `Docs/Project/**`, nor in `SitkaP1.Ui.csproj`, `MultiRoutes.cs`, any other `src/Ui/multi/*.js`,
any C# file or `adapter.js`. No new served module. No `routing-ledger.jsonl`.

## Verification run (exact commands, run at `70cb5a61` from the worktree root)

| # | Command | Result |
|---|---|---|
| 1 | `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS**: `Build succeeded. 0 Warning(s) 0 Error(s)` |
| 2 | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **PASS**: `MODULE-GRAPH PASS: 31 modules, acyclic, all reachable from main.js, 1 module script tag` |
| 3 | `node Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-species-geometry.mjs` | **PASS**: `SPECIES-GEOMETRY PASS: 31 assertions` (FAIL at base on the stale cropHalos expectation) |
| 4 | `node Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-log-orientation.mjs` | **PASS**: `LOG-ORIENTATION PASS: 8 finite bearings + 5 non-finite defaults + sloped normal verified under right-handed FR-7` |
| 5 | `node Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-scots-pine-assets.mjs` | **PASS**: `SCOTS-PINE-ASSETS PASS: 30 assertions` |
| 6 | `python3 -I Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-pine.py --check --exports /media/jer/ZX20/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202` | **PASS**: block reproducible PASS; pine-provenance.json PASS; exit 0; writes nothing |
| 7 | `python3 -I Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-assets.py --zip /home/jer/Downloads/CCF_Woodland_Asset_Pack_V2.zip --check` | **PASS**: block PASS, provenance PASS, manifest PASS; V2 block sha256 `a6cc013c…84b0` (3,359,718 bytes) unchanged |
| 8 | `git diff --stat 610d9296 HEAD` / `git status --porcelain=v1` | **PASS**: only allowed paths; clean tree; no generated-block hand edits (G6/G7 reproduce) |

U03 covers:
- nine models with the manifest reference dims; seed → variant mapping; LOD0 triangles 9,628 / 8,280 / 9,664 and
  LOD0 > LOD1 > LOD2;
- six 1k textures with null JPEG meanHex; `ASSET_SPECIES` includes `scots-pine`;
- every variant × LOD resolves with geometry, material and COLOR_0;
- two-tone bark: lower ≠ upper, and upper trunk **===** crown branch material;
- material parameters (vertexColors, normal scales 1.4 / 1.0 / 0.8, alphaTest 0.45, DoubleSide); pine foliage in the
  MG-06 list; V2 bark material unchanged;
- a 30-pine mixed stand:
  - renderPath `asset` with `asset:scots-pine:Crown/Trunk`, all three seeds used, null-safe summary;
  - no visible procedural pine crown batch, only invisible shadowless proxies;
  - 30 pine layer records, seed = `visualHash % 3`, V2 variants unchanged;
  - 36 pine batches (3 variants × 3 LODs × 4 primitives) sharing payload geometry and the 3 materials;
  - exact transforms: reference top/DBH ring/crown base/crown radius land on authoritative H / D/2 / B / R, max error
    2.1e-6 m;
  - LOD0 batches carry each trunk/crown matrix on its two Trunk/two Crown primitives;
  - LOD switching rewrites instance data only;
  - pick-proxy lookups cover every pine; pine deadwood is procedural;
- deterministic rebuild; scene dispose leaves shared resources alone; disposing the mount twice releases 36 pine
  geometries and 3 materials exactly once.

Additional checks (not in the brief's gate list):
- **Mutation check of U03**: five deliberate faults, each caught.
  - Pine variant special case removed → "all three pine seeds used" fails.
  - `scots-pine` dropped from `ASSET_SPECIES` → fails.
  - Crown branch given the lower-bark material → two-tone assertion fails.
  - Pine materials disposed twice → exactly-once assertion fails.
  - Crown Y offset +1 cm → transform assertion fails (1.00e-2).
  Mutants were run in a temp copy outside the repository and then deleted.
- **V2 parity vs base** (`v2-parity-cmp.mjs`, run outside the repository against base `610d9296` geometry.js and the
  candidate):
  - a stand without pine (sitka/oak/beech/birch/alder/unknown, Pending/Approved fell, crop trees, selection, V2 stumps,
    snags and logs): all 120 drawn objects identical (name, type, count, visibility, material, instance matrices,
    instance colours), and the 21 asset records, counts, species summaries and management diagnostics identical;
  - the same stand with 7 pines: the 21 sitka/oak/beech asset records and all 118 non-pine objects identical (pine
    batches and the shared `trunk:spruce` batch excluded, since pine now joins it as a proxy); non-pine species
    summaries and V2 material names/order identical.
- **Served module**: started the Release `sitkap1-ui.dll` on a scratch copy of `fixtures/derived`
  (XDG_DATA_HOME scratch) and fetched `/s/<cap>/multi/map/view25d/geometry.js`:
  - HTTP 200, `text/javascript`, 13,108,649 bytes, sha256 equal to the working file
    (`efdbee78ec2e48331897a0a746158a415e2396369db5f891408517b7018ef6c1`, identical to `geometry.js` at `70cb5a61`);
  - clean SIGINT stop (exit 0), stderr empty.

## Remaining gates (NOT TESTED)

- **Browser rendering / CDP driver** (`run-view25d-slice-edge.sh`): needs Windows Edge + Windows node, which this Linux
  host lacks. Not run, so there is no screenshot of the textured pine and no visual check of the two-tone bark, COLOR_0
  tint or foliage normal map in WebGL.
- **FPS / frame time** with pine at LOD0/1/2: NOT TESTED.
- **WebGL leak check** across camera orbit and 2D↔2.5D toggle (memory geometries/textures constant): NOT TESTED. Node
  proves exactly-once disposal of the shared pine resources only.
- Texture decode of the embedded JPEG data URIs in the browser: NOT TESTED. Node has no `Image`, so the materials are
  untextured there.
- Unity: not applicable (no Unity files touched); not run.

## Known limitations

1. **Foliage tips exceed the authoritative envelope.** By design, the pine reference (r = 3.1 m p99 visible spread,
   h = 20 m) is an art calibration. The GLB card tips reach crown y 20.3–21.0 m and radius 3.6–4.7 m (LOD2 largest), and
   pads hang 0.4–1.6 m below the 11.8 m crown base. After scaling, pine foliage can therefore rise about 0.3–1.7 m above
   the engine height. That can poke through the canopy-height marks, which float `OVERHEAD_CLEARANCE_M` = 0.5 m above H.
   Pine card tips can also reach about 1.3–1.5 × R sideways. Sitka, oak and beech match their envelope exactly. The brief
   requires manifest reference dims (not bounding boxes), so I followed it. If marks clipping into pine tips looks wrong
   in the browser, the fix is a presentation decision for the owner.
2. **COLOR_0 tint and foliage normal map.** The brief does not mention either. I carried COLOR_0 because the manifest
   defines the pine look as "baseColor × COLOR_0", and I used the foliage normal map because the brief names the
   `scots-pine-foliage-normal` key. V2 foliage has no normal map. Lambert with a screen-space normal map on double-sided
   cards could shade differently from the Blender check (the workshop's "near-black crown" risk). It needs browser
   review.
3. **Page payload.** `geometry.js` is 13.1 MB (+5.7 MB), plus six 1k textures decoded per page (about 4 MB each on the
   GPU before mips). The load-time and memory impact is not measured.
4. **All-or-nothing texture readiness.** Pine texture keys join the shared `whenReady`. If one pine JPEG failed to
   decode, the whole asset set would fall back to procedural, which is existing behaviour for V2/ground texture failures.
   A pine *payload decode* failure falls back for pine only.
5. **Pine deadwood stays procedural** (no pine deadwood assets in Pass 3).
6. **Workshop status text.** The workshop's own `PINE-REPORT.md` and manifest status still read "stopped for owner final
   visual sign-off". I relied on the task brief's statement that Pass 3 is approved.

## Unrelated work preserved

The worktree was clean at start (`git status --porcelain=v1` empty after `checkout -B` at `610d9296`). There were no
unrelated changes, and no stash, reset, rebase or push. `.p0ref/` is git-ignored and was left in place. The scratch
directories under `/tmp` used for comparison, mutants and the served-module check were removed.

## Decisions needed

None blocking. Optional owner/orchestrator follow-ups after browser review: limitation 1 (marks vs pine tips) and
limitation 2 (foliage normal map look).

## Worker assessment

Ready for independent review: **yes**, for code, model, scale, pick and disposal invariants. Not ready to call
browser-verified: the visual, FPS and leak gates are NOT TESTED.

## Recommended next step

Orchestrator creates the docs-only review branch and dispatches an independent (non-author) reviewer. After that, run
`tests/view25d-slice/run-view25d-slice-edge.sh <external evidence dir>` on the Windows/Edge host to cover U01–U03, the
CDP driver at 1920×1080 and 1280×720, screenshots of a pine stand (two-tone bark, three seeds, crop/fell marks over pine
crowns) and the leak and FPS telemetry.
