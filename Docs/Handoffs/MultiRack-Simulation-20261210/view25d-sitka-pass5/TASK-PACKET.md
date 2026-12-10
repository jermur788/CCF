# TASK PACKET — Wire Sitka Spruce Pass 5 into the 2.5D Stand View

Status: READY FOR BUILDER
Coordinator: DeepSeek V4.1 Flash (read-only: preflight, worktree, provenance, audit)
Builder: Claude Opus 5.5 (`high`/`max` effort)
Independent reviewer: a different model/provider on a fresh read-only thread in its own clean worktree

## 1. Mission

Wire the owner-approved Sitka Spruce Pass 5 interactive models (`LOD0`, `LOD1`, `LOD2`; interior, edge, open-grown)
from the offline Blender workshop into the unified 2.5D stand view on `origin/integration/2d-sim`, preserving the
solid mipmap canopy, the Coillte olive-grey-green colour, the 0.45 alpha cut-off, and engine-driven scaling.

This is a presentation/asset-wiring task. Do not change forestry/ecology simulation, saves, Core, Unity, or the
frozen reference baselines.

## 2. Repository, base and branch

- Repository: `https://github.com/jermur788/CCF`
- Worktree to use exclusively: `/media/jer/Files/CCF-2d-worktrees/multi-2d-sitka-pass5-feature-20261210`
- Branch (already created by the coordinator): `feat/multi-2d-sitka-pass5-assets-v1`
- Base is the latest `origin/integration/2d-sim` tip recorded before branching:
  - `BASE = 74e90a7b08ce3b9ace7552dbe4fcae6874e1191f`
  - Commit subject: `Combine Multi-Size Rectangular Woodland Repair (West/East Edge Guard & Verified 29/29)`
- Protected `origin/main` (must remain untouched): `bdeb6a324acaf4129c10fb0846faac8b64974360`
- Do not merge, rebase onto, or push `integration/2d-sim` or `main`. Stop before merge.

## 3. Hard boundaries

Allowed writable paths only:

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/**` (packer, provenance, README)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs` and `Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj`
  **only if** existing asset delivery genuinely requires it
- `Tools/MultiRackSitkaP1Lab/tests/view25d-**` (targeted 2.5D Sitka / asset / slice tests only)
- `Docs/Handoffs/MultiRack-Simulation-20261210/view25d-sitka-pass5/**`

Strictly forbidden (zero edits):

- `Tools/MultiRackSitkaP1Lab/src/Core/**`
- `Tools/MultiRackSitkaP1Lab/src/Ui/wwwroot/**`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js`
- `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`
- `.p0ref`, `origin/main`, `origin/integration/2d-sim`, and all frozen baselines
- Anything in the workshop folder (read-only source)

Other rules:

- Never include the owner's personal name in code, comments, UI copy, commit messages, or handoff docs.
- Call extraction corridors **racks** (never "lanes" or "areas") in player-facing copy.
- Do not use the legacy `UnityEngine.Input`, do not add packages/dependencies, do not edit generated folders.
- Do not modify unrelated files. Report unrelated changes before touching anything.
- Do not run `build-p0-core-ref.sh`.
- Protected ports `:33767`, `:43649`, `:46593` must stay untouched.

## 4. Workshop source (STRICTLY READ-ONLY)

Root: `/media/jer/Videos/ZX20-Backup-20261207/data/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202/`

Read first:

- `reports/SITKA-PASS5-REPORT.md`
- `exports/asset-manifest.json` (`sitkaPass5` block)
- `exports/SHA256SUMS.txt`

Ingest **only** these nine interactive GLBs (never the ~500k-tri `*-master.glb` files):

| Growth form | LOD0 | LOD1 | LOD2 |
|---|---|---|---|
| interior | `exports/sitka-spruce-mature-lod0.glb` (10,326 tri, 3,404,204 B) | `exports/sitka-spruce-mature-lod1.glb` (3,280 tri, 2,860,300 B) | `exports/sitka-spruce-mature-lod2.glb` (120 tri, 2,413,952 B) |
| edge (`+X` open side) | `exports/sitka-spruce-mature-edge-lod0.glb` (10,226 tri, 3,394,280 B) | `exports/sitka-spruce-mature-edge-lod1.glb` (3,240 tri, 2,850,020 B) | `exports/sitka-spruce-mature-edge-lod2.glb` (120 tri, 2,639,452 B) |
| open-grown | `exports/sitka-spruce-mature-open-lod0.glb` (10,404 tri, 3,409,328 B) | `exports/sitka-spruce-mature-open-lod1.glb` (3,252 tri, 2,847,772 B) | `exports/sitka-spruce-mature-open-lod2.glb` (120 tri, 2,555,904 B) |

Verified SHA-256 (all nine match `exports/SHA256SUMS.txt`):

- interior LOD0 `ef8dce5b27d718d9e1b57d7a914f3811e5c3fc8138f571872cd72172718df24b`
- interior LOD1 `2ff6b9a324045aa54129c0f2891a87c7b265794c2523bdc3cb18d947dea0cc2d`
- interior LOD2 `75e994014c78defe62ac8c05f6281ae8fbfb38b11a4218e65f359a842b50f64a`
- edge LOD0 `5e6c9d9be1ff9a8a1aa55d6415228ab3fff147075a62b91d8c0828ebe26c0b29`
- edge LOD1 `828d5640fd563d3cd4f017e439af6d190451bdd465fa0ff0f2a8e86408497f4a`
- edge LOD2 `965ae9b821b826213139e671fe96fbb0dbe57dda478efbf598ad9ddc8a619e36`
- open LOD0 `871f9375b519a5a8fe2ff0c8e49840765aa346d1f201823ea39a10b18e211a54`
- open LOD1 `d31947a206c795cb809e9d26229fa046e4aa4591d8157aea0b9712ef2d2beb45`
- open LOD2 `47f08ee22c6cb4ebe949e3fe188c5977de480c22d384e7d91d79d8095a0cb4db`

Pass 5 reference dimensions and measured visible crown radii (from `exports/asset-manifest.json`,
`sitkaPass5.growthForms`; visual sign-off locked 2026-12-10):

```json
{
  "interior": { "heightM": 22.0, "dbhM": 0.34, "crownBaseM": 8.0, "crownRadiusM": 2.8,
                "visibleCrownRadiusMaster": { "p95": 2.85, "p99": 3.11, "max": 3.44 } },
  "edge":     { "heightM": 22.0, "dbhM": 0.38, "crownBaseM": 1.7, "crownRadiusM": 3.6,
                "visibleCrownRadiusMaster": { "p95": 3.99, "p99": 4.38, "max": 4.93 } },
  "open":     { "heightM": 20.0, "dbhM": 0.50, "crownBaseM": 1.1, "crownRadiusM": 4.2,
                "visibleCrownRadiusMaster": { "p95": 4.24, "p99": 4.59, "max": 5.00 } }
}
```

Apply the **exact measured p95 radii** (2.85 / 3.99 / 4.24 m) as the per-form `reference.crownRadiusM` used by the
existing `assetTreeTransforms(ref, H, D, R, B)` formula. Use the form's design `heightM` / `dbhM` / `crownBaseM`
as the other reference dimensions. Scaling remains strictly engine-driven: no forestry math in JS.

Edge orientation ruling: the edge form's open (light) side is glTF `+X`; the display layer must yaw edge trees so
`+X` points out of the stand toward open space/racks, with subtle natural yaw variation. Other forms have no
preferred facing.

LOD2 facts (verified by the coordinator from the GLBs):

- 120 triangles total (Trunk 16, Crown 104), `Crown` uses a 4-plane impostor + opaque shell.
- Materials: `M_SitkaImpostor` (interior), `M_SitkaImpostor_Edge` (edge), `M_SitkaImpostor_Open` (open),
  each `alphaMode: "MASK"`, `doubleSided: true`, **no authored `alphaCutoff`** (glTF default 0.5), and the
  `Trunk` uses `M_SitkaBark_1k`.
- Impostor atlases (embedded byte-identically in the GLBs): `sitka_impostor_albedo.png` (1,634,908 B),
  `sitka_edge_impostor_albedo.png` (1,860,340 B), `sitka_open_impostor_albedo.png` (1,776,802 B).
- The packet requires the runtime's foliage/impostor cut-out to be **0.45**, matching the Pass 5 mipmap
  verification; do not rely on the glTF default 0.5.

## 5. Existing conventions to follow (inspected at base)

The live base already packs Sitka/oak/beech into the `GENERATED TREES PAYLOAD` block of
`src/Ui/multi/map/view25d/geometry.js` via `src/Ui/multi/map/view25d/assets/pack-trees.py`:

- `TREES_PAYLOAD_META` / `TREES_PAYLOAD_BLOB_BASE64` / `TREES_PAYLOAD_TEXTURES`.
- Model keys: `<species>:<variant>:<lod>`, variants `mature` / `dominant` / `suppressed` (art labels only).
- Textures are embedded once each, byte-for-byte; the Sitka bark normal is shared with the PINE block
  (`scots-pine-bark-normal`, SHA-256 `7172a451bf6a84166cdf2a8b2adbfe701ae98a255f2cf87b2046191312d8384b`).
- All non-Sitka blocks (`ASSET`, `GROUND`, `PINE`, `HEDGEROW`, `HEDGEBANK`, `DEADWOOD`, `REGEN`) must remain
  byte-identical; `REGEN` stays last.
- At runtime, `geometry.js` lets the TREES models replace the V2 living models of the same keys in place.
- `assetTreeTransforms` (geometry.js ~line 3996) is the authoritative scaling formula; `ASSET_LOD_RULES`
  (~line 1982) owns projected-crown LOD hysteresis and budgets.
- Readiness today: `CORE = V2 + TREES + ground textures`; `PINE` is separate. This is why a pending TREES
  texture decode currently also hides the V2 deadwood fallbacks.

## 6. Required implementation

1. **Interactive Pass 5 ingestion (all three growth forms).**
   - Extend `pack-trees.py` to ingest the nine interactive GLBs above and emit all three Sitka forms across
     LOD 0/1/2. Map the existing art-variant keys to the forms deterministically; document the mapping in
     `trees-provenance.json` and the handoff. A sensible mapping is
     `mature -> interior`, `dominant -> edge`, `suppressed -> open`, unless an existing engine/display signal
     gives a stronger, still presentation-only rule. Do not invent forestry classes.
   - Remove the old derived 718-triangle Sitka LOD2 path and the "22-triangle impostor not shipped" rule;
     this packet explicitly requires the workshop's 120-triangle Pass 5 LOD2 impostor.
   - Keep oak, beech, pine, deadwood, regen, ground and hedgerow blocks byte-identical.
   - Embed the Sitka bark albedo, bark normal (shared with PINE), foliage albedo, and the three impostor
     atlases once each. Zero per-tree texture duplication. Share textures across instances and LODs.
   - Handle the `M_SitkaImpostor*` materials (MASK, double-sided, no normal map) as their own texture keys,
     distinct from the LOD0/LOD1 foliage key.
   - Update `trees-provenance.json` with exact pins, triangle counts, byte sizes, reference dimensions,
     measured p95 radii, form mapping, and the LOD2 impostor facts.
   - `pack-trees.py --check` must reproduce `geometry.js` and `trees-provenance.json`. Add/verify a check that
     all non-TREES blocks are byte-identical to base.

2. **Engine-driven scaling and Pass 5 crown radii.**
   - Keep separate `Trunk` and `Crown` nodes; keep the existing `assetTreeTransforms` contract driven only by
     engine `heightM`, `dbhCm`, `crownRadiusM`, `crownBaseHeightM`.
   - Use per-form reference dimensions and the measured p95 radii (2.85 / 3.99 / 4.24 m).
   - Preserve subtle deterministic per-tree variation and readable PendingFell/ApprovedFell tints.

3. **Solid canopy and prior Sitka wiring guards.**
   - Keep `ASSET_FOLIAGE_ALPHA_TEST = 0.45` for foliage and impostor cut-outs; keep mipmap-friendly texture
     settings. No return of Pass 3 see-through haze.
   - Edge form: orient `+X` outward toward open space/racks with subtle natural yaw variation.
   - LOD2 is now 120 tri: ensure large trees partially panned near the viewport edge do **not** pop early to
     LOD2 while foliage is still on screen. The current on-screen margin uses engine crown radius + 1 m; the
     Pass 5 impostor planes extend farther than the p95 radius, so widen the guard appropriately and test it.
   - Sitka stumps, snags, and fallen logs must keep drawing from the main V2 asset pack while Pass 5 textures
     load; never flash as plain procedural stand-ins. Split/decouple readiness so deadwood depends only on its
     own V2 textures and does not wait for TREES.
   - Diagnostics must report the Sitka asset tier actually drawn (form, LOD, source GLB, whether impostor,
     texture-group states) and fall back cleanly on decode/load failure.
   - Keep Stand Inspector fly-in, bark/crown picking, `1`–`5` badges, Crown Transparency toggle, and camera
     controls intact.

4. **Tests.**
   - Update `tests/view25d-slice/test-realistic-trees.mjs` for the new per-form references, sources, LOD2
     impostor, texture set, and material sharing.
   - Add targeted fast Linux Node checks under `tests/view25d-**` for:
     - all nine Pass 5 LODs decode with exact pins / triangle counts / reference dims;
     - all three forms are actually drawn and the edge form faces outward with bounded yaw variation;
     - LOD2 early-pop guard for a large partially panned tree;
     - deadwood keeps drawing while TREES textures are pending;
     - picking and diagnostics report the drawn Sitka tier;
     - TREES decode/load failure falls back cleanly.
   - Wire the new checks into the existing slice runner where appropriate.

## 7. Verification (required)

Run inside `Tools/MultiRackSitkaP1Lab`.

Toolchain actually verified on this machine (the packet's `$HOME/.dotnet/dotnet` and `$HOME/.local/node/bin`
do not exist here; use these equivalents and report them honestly):

- .NET: `dotnet` resolves to `/usr/bin/dotnet`; `dotnet --version` under the lab's `global.json` is `8.0.133`
  (SDK 10 is also installed but `global.json` pins 8.0.133 with `rollForward: latestPatch`). Never force SDK 10.
- Node: real Linux `node` v26.15.0 at
  `/home/jer/.local/share/vite-plus/js_runtime/node/26.15.0/bin/node`; prepend that directory to `PATH` and
  verify `which node` is not `node.exe`.
- `.p0ref`: already copied read-only into `Tools/MultiRackSitkaP1Lab/.p0ref/` by the coordinator;
  `SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.
  Never run `build-p0-core-ref.sh`.

Required checks:

1. `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` — **0 warnings, 0 errors**.
2. `node build/2d-gate/module-graph.mjs` — **PASS** (acyclic, 1 module script tag; report exact module count;
   base is 41).
3. Packer `--check` — TREES block and provenance reproducible; all non-TREES blocks byte-identical to base.
4. Targeted fast Linux Node suites — **PASS**:
   - `tests/view25d-slice/test-realistic-trees.mjs` and the new/updated Pass 5 LOD, edge-panning,
     deadwood-loading, picking, diagnostics checks;
   - 2.5D slice unit runner with `SKIP_DRIVE=1` (no browser driver), and
     `turntable.test.mjs`.
5. `git diff --check` clean; `.p0ref` SHA-256 unchanged; file-fence audit clean; no stray servers/browser
   processes.

Known pre-existing base failures to disclose honestly if encountered (do not mask):
`test-asset-geometry`, `test-asset-log-orientation`, and 4 of 119 `management-graphics` checks.

Explicitly SKIP: the two waived legacy CDP drivers (`REV-B3` / `REV-B4`), `build/2d-gate/selftest.sh`,
full `2d-gate.sh`, `Core.Tests`, `Phase1Save.Tests`, and Unity.

## 8. Deliverable

- Commit the implementation on `feat/multi-2d-sitka-pass5-assets-v1`.
- Publish `BUILD-HANDOFF.md` in this folder (`Docs/Handoffs/MultiRack-Simulation-20261210/view25d-sitka-pass5/`)
  recording:
  - copied/packed GLB filenames, growth form, LOD, triangle counts, byte sizes, SHA-256;
  - exact reference dimensions and measured p95 radii applied;
  - texture keys, byte sizes, SHA-256, sharing/dedup decisions;
  - the form mapping and edge-orientation rule;
  - the readiness split and deadwood loading guard;
  - exact Linux `node` path/version and `dotnet --version`;
  - every check run and its exact counts/result, including any pre-existing base failures;
  - files changed and confirmation of the file fence;
  - confirmation that `origin/main` and `origin/integration/2d-sim` were not touched.
- Push `feat/multi-2d-sitka-pass5-assets-v1` to `origin`.
- Do **not** merge. Do **not** create the review branch; the coordinator will create a clean review worktree
  at the exact feature HEAD and dispatch an independent reviewer.

## 9. Stop and report if

- Required work would materially change design, ecology, save architecture, frozen/reference behavior,
  dependencies, destructive repository state, or ownership boundaries.
- A source file or pin does not match the workshop manifest/checksums.
- The file fence cannot be honored.
- You cannot complete the required verification for an environmental reason.
