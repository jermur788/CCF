# BUILD HANDOFF — Wire Sitka Spruce Pass 5 into the 2.5D Stand View

- Builder: Claude Opus 5.5 (claudeAgent), maximum reasoning effort
- Branch: `feat/multi-2d-sitka-pass5-assets-v1` (base `74e90a7b08ce3b9ace7552dbe4fcae6874e1191f`, the `origin/integration/2d-sim` tip)
- Worktree: `/media/jer/Files/CCF-2d-worktrees/multi-2d-sitka-pass5-feature-20261210`
- Status: **BUILT AND VERIFIED (Node / .NET gates below). NOT merged. Browser / GPU rendering NOT verified** (CDP drivers waived
  by the packet; no live visual check was run). Ready for the independent review.
- Evidence (outside the repository): `/media/jer/Files/CCF/Verification/view25d-sitka-pass5-20261210/`

## 1. What changed, in plain words

1. **Pass 5 models packed.** `pack-trees.py` now packs the nine owner-locked Pass 5 interactive Sitka GLBs (interior / edge /
   open-grown x LOD 0/1/2) into the generated TREES block. LOD2 is the workshop's own 120-triangle impostor; the old far LOD
   derived offline from the pass-1 LOD1 (718 triangles) and the "impostor not shipped" rule are gone. Oak and beech are
   unchanged (proved byte-for-byte at the decoded-data level, section 6). Every other generated block is byte-identical.
2. **Growth forms.** The existing art variants select the three approved forms deterministically: `mature` = interior,
   `dominant` = edge, `suppressed` = open-grown. The variant still comes from the tree ID's display hash, exactly as for every
   other asset species. Presentation only; no forestry class is inferred and nothing flows back to the engine.
3. **Engine-driven scaling with the measured crown radii.** Each form uses its design height / DBH / crown base and, as the
   reference crown radius, the measured visible p95 radius (2.85 / 3.99 / 4.24 m). `assetTreeTransforms` is unchanged.
4. **Edge trees face out.** Edge-form trees are yawed so their open side (glTF `+X`) points out of the rack across the nearest
   rack boundary edge, plus a subtle deterministic variation of at most 15 degrees either way.
5. **Readiness split.** The realistic TREES textures are now their own texture group. The V2 deadwood fallbacks, the V2 living
   fallback and the ground (CORE) no longer wait for the large Pass 5 atlases, so Sitka stumps, snags and fallen logs keep
   drawing from the V2 asset pack while the Pass 5 textures load.
6. **LOD2 early-pop guard.** A tree now counts as off-screen only when nothing it can draw at any LOD can reach the viewport
   (conservative box of all its LOD geometry through its own instance matrices, never smaller than the old radius + 1 m test).
7. **Diagnostics** report the Sitka tier actually drawn (growth form, LOD, source GLB + pin, impostor, texture-group states),
   through the asset layer (`tierOf`, `stats().tiers`, `stats().sitka`), the build (`built.sitka`), the asset diagnostics
   (`trees.sitka`), the adapter test hooks (`assetTierOf`) and the hover diagnostics (`hoverInfo.assetTier`, never shown).

## 2. Packed GLBs (workshop `Realistic-Tree-Pilot-20261202/exports`, read only)

All nine match the task packet pins and `exports/SHA256SUMS.txt`. No master GLB is read or packed.

| Form (art variant) | LOD | File | Triangles (Trunk + Crown) | Bytes | SHA-256 |
|---|---|---|---|---|---|
| interior (`mature`) | 0 | `sitka-spruce-mature-lod0.glb` | 10,326 (764 + 9,562) | 3,404,204 | `ef8dce5b27d718d9e1b57d7a914f3811e5c3fc8138f571872cd72172718df24b` |
| interior (`mature`) | 1 | `sitka-spruce-mature-lod1.glb` | 3,280 (426 + 2,854) | 2,860,300 | `2ff6b9a324045aa54129c0f2891a87c7b265794c2523bdc3cb18d947dea0cc2d` |
| interior (`mature`) | 2 | `sitka-spruce-mature-lod2.glb` | 120 (16 + 104) | 2,413,952 | `75e994014c78defe62ac8c05f6281ae8fbfb38b11a4218e65f359a842b50f64a` |
| edge (`dominant`) | 0 | `sitka-spruce-mature-edge-lod0.glb` | 10,226 (818 + 9,408) | 3,394,280 | `5e6c9d9be1ff9a8a1aa55d6415228ab3fff147075a62b91d8c0828ebe26c0b29` |
| edge (`dominant`) | 1 | `sitka-spruce-mature-edge-lod1.glb` | 3,240 (234 + 3,006) | 2,850,020 | `828d5640fd563d3cd4f017e439af6d190451bdd465fa0ff0f2a8e86408497f4a` |
| edge (`dominant`) | 2 | `sitka-spruce-mature-edge-lod2.glb` | 120 (16 + 104) | 2,639,452 | `965ae9b821b826213139e671fe96fbb0dbe57dda478efbf598ad9ddc8a619e36` |
| open (`suppressed`) | 0 | `sitka-spruce-mature-open-lod0.glb` | 10,404 (382 + 10,022) | 3,409,328 | `871f9375b519a5a8fe2ff0c8e49840765aa346d1f201823ea39a10b18e211a54` |
| open (`suppressed`) | 1 | `sitka-spruce-mature-open-lod1.glb` | 3,252 (204 + 3,048) | 2,847,772 | `d31947a206c795cb809e9d26229fa046e4aa4591d8157aea0b9712ef2d2beb45` |
| open (`suppressed`) | 2 | `sitka-spruce-mature-open-lod2.glb` | 120 (16 + 104) | 2,555,904 | `47f08ee22c6cb4ebe949e3fe188c5977de480c22d384e7d91d79d8095a0cb4db` |

Packed primitives: LOD0 / LOD1 = Trunk bark (`M_SitkaBark_1k`, normal scale 3.2), Trunk dead stubs (`M_SitkaDeadwood_1k`,
2.0), Crown branches (`M_SitkaBranch_1k`, 2.0), Crown needles (`M_SitkaFoliage_1k`, MASK 0.45, double-sided); open LOD1 has no
dead stubs. LOD2 = Crown impostor (`M_SitkaImpostor` / `_Edge` / `_Open`, 104 triangles) + Trunk bark (16 triangles).

The manifest is pinned to the owner-locked Pass 5 manifest (SHA-256 `6258d2343527b00760ec6cb7fc0134d982d4cc652b7db0d8d8a8a55df0061290`,
`sitkaPass5.approval.locked = true`, 2026-12-10); every value used is cross-checked against it.

## 3. Reference dimensions and measured crown radii applied

| Form | heightM | dbhM | crownBaseM | crownRadiusM used (= master p95) | design crownRadiusM (not used) | p99 / max |
|---|---|---|---|---|---|---|
| interior | 22.0 | 0.34 | 8.0 | **2.85** | 2.8 | 3.11 / 3.44 |
| edge | 22.0 | 0.38 | 1.7 | **3.99** | 3.6 | 4.38 / 4.93 |
| open | 20.0 | 0.50 | 1.1 | **4.24** | 4.2 | 4.59 / 5.00 |

`assetTreeTransforms(ref, H, D, R, B)` is unchanged: trunk `[D/d, H/h, D/d]`, crown `[R/r, (H-B)/(h-b), R/r]` lifted by
`B - b * sy`, from the engine `heightM` / `dbhCm` / `crownRadiusM` / `crownBaseM` only. The per-tree display variation (±5 %
elliptical crown at constant area, lean ≤ 2°, foliage value / hue) and the PendingFell / ApprovedFell tints are unchanged.

## 4. Textures (TREES block)

| Key | Workshop file | Size | Bytes | SHA-256 | Decision |
|---|---|---|---|---|---|
| `sitka-spruce-bark` | `textures/sitka/sitka_bark_albedo_1k.jpg` | 1024² | 300,085 | `3ac554927edc12d06951d56f97f13f3e62a68871ee250c2fef92b732b09cd7fc` | embedded once (all 9 GLBs embed it byte-identically) |
| `sitka-spruce-bark-normal` | `textures/sitka/sitka_bark_nor_gl_1k.jpg` | 1024² | 469,004 | `7172a451bf6a84166cdf2a8b2adbfe701ae98a255f2cf87b2046191312d8384b` | **shared** with PINE `scots-pine-bark-normal` (not embedded) |
| `sitka-spruce-foliage` | `textures/sitka/sitka_foliage_albedo_1k.png` | 1024² | 896,530 | `ed8c3c3f1c0cb0ece2d4c7a485ce44363d0ece485c8c6856e0701edf96f17278` | embedded once (6 LOD0/LOD1 GLBs) |
| `sitka-spruce-impostor-interior` | `textures/sitka/sitka_impostor_albedo.png` | 2048×1024 | 1,634,908 | `291521a72b940e6243a5cb5c66f8c9aa165b824ac69e666435e10cdd0f8ec318` | embedded once |
| `sitka-spruce-impostor-edge` | `textures/sitka/sitka_edge_impostor_albedo.png` | 2048×1024 | 1,860,340 | `b6d630d914623580c8d8d7e1d1f31aede541e49225a6b413e6015da0d1b1a2f4` | embedded once |
| `sitka-spruce-impostor-open` | `textures/sitka/sitka_open_impostor_albedo.png` | 2048×1024 | 1,776,802 | `29fe3d892e7dcc3453010a53f7efc57406b3dc0bb8d3cb0501ddc7531c9d2a52` | embedded once |
| `sessile-oak-bark` / `-bark-normal` / `-foliage` | `textures/oak/oak_*_1k.*` | 1024² | 423,539 / 526,363 / 621,666 | `4eeb12b2…` / `c86b7018…` / `a8591f3b…` | unchanged |
| `beech-bark` / `-bark-normal` / `-foliage` | `textures/beech/beech_*_1k.*` | 1024² | 391,366 / 237,798 / 639,508 | `a3262764…` / `280714d7…` / `800445a4…` | unchanged |

11 embedded + 1 shared; every embedded image is byte-identical to the image inside the GLBs that sample it; zero per-tree or
per-LOD duplication (one Texture per key per mount, shared by every instance, LOD and form). The impostor atlases have their
own keys, distinct from the needle atlas. Foliage normal maps and 2k maps are not embedded (as before). TREES block:
8,849,311 → **17,226,582 bytes** (sha256 `25f3255fd2c8a73bf3b0e46d33b573e7ad0db217450add6f399c00ee39af4da4`); `geometry.js`
36,745,940 → 45,151,752 bytes, almost all of it the three impostor atlases (~7 MB of base64).

**Impostor cut-out.** The three impostor materials are alphaMode MASK, double-sided, no normal map, and have **no authored
`alphaCutoff`** (glTF default 0.5). The runtime cuts them out at `ASSET_FOLIAGE_ALPHA_TEST` **0.45** (the Pass 5 mipmap
verification value), like the needles; the payload records the authored value as `null`. The Crown Transparency toggle scales
their alphaTest with opacity and restores 0.45 exactly (tested).

**Inputs located by pin.** The workshop's oak pass 2 rebuilt `exports/sessile-oak-*` on 2026-12-10 (another session, in
progress). The approved pilot oak GLBs are byte-identical in `archive/oak-pilot-20261203/exports/`, so the packer locates every
input by its SHA-256 pin: canonical path first, then the archived copy (`INPUT_FALLBACKS`). The model `source` stays the
canonical `exports/...` name, so the oak models are unchanged. No workshop file was written, moved or deleted.

## 5. Form mapping, edge orientation, readiness split, deadwood guard, LOD guard

- **Form mapping:** `mature` → interior, `dominant` → edge, `suppressed` → open (deterministic; the art variant index is the
  existing display-hash choice). Each form is its own instance bucket group (3 groups for Sitka).
- **Edge orientation rule:** for an edge-form tree, `nearestRackEdge(rack polygon, x, z)` gives the outward normal of the
  nearest boundary edge; yaw = `atan2(nz, nx)` (Three.js `rotateY` sends `+X` to world `(cos, sin)` in `(xM, zM)`) plus a
  deterministic variation `(hashUnit(displayHash, 0, 0, 61) * 2 - 1) * 15°`. Interior and open trees keep the display yaw.
  Rack polygon edges face open ground, a neighbouring rack, or the extraction rack between racks, so "out of the rack" is
  "toward open space / racks". Without a usable polygon the tree keeps its display yaw (counted in `built.sitka.edgeWithoutPolygon`).
- **Readiness split:** CORE = the 11 V2 textures (always the V2 block's own images, including the V2 Sitka bark normal) + 6
  ground textures; TREES = the 11 realistic textures, loaded under their own cache keys (`trees:<key>`) into their own Texture
  objects; PINE unchanged. Living Sitka / oak / beech: TREES ready → realistic models; TREES pending → hidden with invisible
  pick proxies (no V2 or procedural flash); TREES failed or unavailable → V2 living models on CORE; CORE and TREES both failed →
  procedural safety net (`livingDrawSource`). The adapter rebuilds once per actual readiness change (scene key carries
  `trees-<state>`; groups settling in the same tick rebuild once). The countryside hedgerow oak / beech, which share the
  realistic textures, now wait for CORE + TREES and fall back to the stylised broadleaf trees if TREES fails.
- **Deadwood guard:** V2 stump / snag / fallen-log models need CORE only (`usesDeadwoodAsset` no longer depends on living-tree
  readiness). While TREES is pending, Sitka deadwood draws from the V2 asset pack on decoded V2 textures (tested in a stand
  build and in a mounted adapter). The workshop DEADWOOD pack still takes over once ready, as before. Note: before the small
  CORE group itself has decoded (the first moments of a cold mount), stumps / snags / logs keep their existing procedural path
  exactly as on base; that window does not depend on the Pass 5 textures.
- **LOD2 early-pop guard:** each asset tree gets a world box of its trunk + crown geometry over all three LODs (through its own
  matrices, padded by `ASSET_LOD_SCREEN_PAD_M` = 1 m); off-screen only if neither that box nor the old radius + 1 m estimate
  reaches the viewport. Tested: three 300 px interior crowns centred 0.3 m past the old margin — where the old rule would draw
  the impostor reaching 0.79 / 0.81 / 1.16 m into view — keep LOD0; a crown beyond the reach of every LOD still drops to LOD2.
  `stats().guardedEdgeTrees` counts trees kept by the box. Budgets and px thresholds (`ASSET_LOD_RULES`) are unchanged.
- **LOD2 trunk stub (added, see section 8):** the impostor planes depict the whole tree, so the LOD2 trunk stub is short
  (9 / 2.7 / 2.5 m). With a high engine crown base the engine-driven crown would float above it (e.g. edge / open at H 20 m,
  crown base 9 m: 5.5 / 5.7 m bare gap). `impostorStubTransform` lengthens that stub for the impostor LOD only (Y only, same
  foot and axis, never shortened) so it meets the crown where the reference model does. LOD0 / LOD1 and `assetTreeTransforms`
  are untouched; at reference dimensions nothing changes.
- **Picking:** unchanged contract. Sitka still picks through its invisible procedural proxies (no new pick batches); the
  picked tree's drawn tier is available via `assetLayer.tierOf(treeId)` and `hoverInfo.assetTier`.

## 6. Verification actually run

Toolchain (verified on this machine): Linux node `/home/jer/.local/share/vite-plus/js_runtime/node/26.15.0/bin/node`
**v26.15.0** (`process.platform` linux, x64; not `node.exe`), `NODE_OPTIONS=--no-warnings`; `dotnet` = `/usr/bin/dotnet`,
`dotnet --version` **8.0.133** (lab `global.json`; SDK 10 not forced). Python `python3 -I -B` (no `__pycache__` left).

| # | Check | Result |
|---|---|---|
| 1 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **Build succeeded, 0 Warning(s), 0 Error(s)** |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS — 41 modules**, acyclic, all reachable, 1 module script tag (base 41) |
| 3 | `pack-trees.py --workshop <root> --check` | **PASS 10/10**: TREES block reproducible; provenance matches; ASSET, GROUND, PINE, HEDGEROW, HEDGEBANK, DEADWOOD, REGEN byte-identical to their pins; block order with REGEN last |
| 3b | Independent comparison against the base commit (`git show 74e90a7b:…/geometry.js`, every block hashed) | **7 of 7 non-TREES blocks byte-identical**, inter-block gaps and file tail identical |
| 3c | Decoded oak / beech models, base snapshot vs feature (every array + field) | **18 / 18 models identical, 6 / 6 textures identical** |
| 4a | `tests/view25d-slice/test-realistic-trees.mjs` (U18, rewritten for Pass 5) | **PASS — 25 assertions** |
| 4b | `tests/view25d-slice/test-sitka-pass5.mjs` (U27, new) | **PASS — 30 assertions**: nine LOD pins / bytes / node triangles / references; impostor facts; textures once; oak / beech vs base; `+X` open side in the data; all three forms drawn; 16 edge trees face out (worst deviation 12.97° ≤ 15° + 2° lean; spread 25°); LOD2 early-pop guard; LOD2 stub meets crown; deadwood while TREES pending (stand + mounted adapter, exactly one more rebuild when TREES settles); tier picking / diagnostics; crown transparency on impostors; TREES texture failure → V2 fallback (+ hedgerow stylised); CORE + TREES failure → procedural |
| 5a | `SKIP_DRIVE=1 tests/view25d-slice/run-view25d-slice-linux.sh <evidence>` | **OVERALL: PASS (27 passed, 0 failed)** — U01–U27 |
| 5b | `tests/crop-turntable/turntable.test.mjs` | **PASS — 47 checks** |
| 5c | Wider targeted Node run (slice U01–U27 + hedgerow + assets + mg-units + turntable) | **30 passed, 3 failed — the 3 known pre-existing base failures only**, each at exact base parity (same passing checks, same first failure): `test-asset-geometry` (18 PASS, then "Sitka/oak/beech report the asset render path…"), `test-asset-log-orientation` (3 PASS, then `TypeError … 'reference'`), `test-mg-units` **4 of 119** (GR-U01, asset crowns above H "worst 1.7e+0 m", SP-U14, UC-U10) |
| 6 | `git diff --check` (and `--cached --check` before commit) | clean |
| 6b | `.p0ref/SitkaLab.Core.dll` SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged; git-ignored, never rebuilt) |
| 6c | Stray processes | my two `VBCSCompiler` build-server processes (from the Release builds) stopped by PID; no lab server, browser or other build server left; protected ports :33767 / :43649 / :46593 untouched |

Baseline at the untouched base (same runner, base snapshot): 29 passed, 3 failed (the same three). U18 at base: 23 assertions.

Not run (waived by the packet): the two legacy CDP drivers (REV-B3 / REV-B4), `build/2d-gate/selftest.sh`, full `2d-gate.sh`,
`Core.Tests`, `Phase1Save.Tests`, Unity. No browser, GPU frame-time, overdraw or VRAM measurement was made.

## 7. Files changed (file fence)

All inside the allowed paths; nothing under `src/Core/**`, `src/Ui/wwwroot/**`, `view25d/surround.js`, `Assets/**`,
`Packages/**`, `ProjectSettings/**`, `Docs/Project/**` or `.p0ref`. `MultiRoutes.cs` / `SitkaP1.Ui.csproj` were not needed.

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-trees.py` — Pass 5 packer (forms, impostor keys, per-form
  references, branch material, inputs by pin, manifest pin, other-block identity check in `--check`).
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/trees-provenance.json` — regenerated.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/README.md` — TREES section rewritten for Pass 5.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js` — TREES block regenerated; runtime: TREES texture group,
  growth forms / edge facing, impostor materials, LOD guard, LOD2 stub, deadwood decoupling, hedgerow wait, diagnostics.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` — scene key + TREES rebuild (counted once per actual change),
  inspection wait, tier diagnostics hooks.
- `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-sitka-pass5.mjs` (new, U27), `test-realistic-trees.mjs` (U18),
  `test-scots-pine-assets.mjs` (U03: Pass 5 Sitka counts / normal scales), `test-scots-pine-adapter-readiness.mjs` (U06: 28
  images in its core bucket = 17 CORE + 11 TREES), `run-view25d-slice-linux.sh` (U27 wired), `drive-view25d-slice.mjs` (not
  run; P01 now expects `trees.state === 'ready'`).
- `Tools/MultiRackSitkaP1Lab/tests/view25d-assets/test-asset-geometry.mjs` — the impostor LOD bucket is expected to carry the
  lengthened-stub trunk matrix (the test is back at exact base parity, still failing only its pre-existing assertion).
- `Docs/Handoffs/MultiRack-Simulation-20261210/view25d-sitka-pass5/` — this handoff, the routing-ledger line, and the
  coordinator's `TASK-PACKET.md` / `PREFLIGHT.md` / ledger (committed unchanged so the review worktree has them).

`origin/main` (`bdeb6a324acaf4129c10fb0846faac8b64974360`) and `origin/integration/2d-sim`
(`74e90a7b08ce3b9ace7552dbe4fcae6874e1191f`) were read only (ls-remote before and after the push); only the feature branch
was pushed. Nothing was merged or rebased.

## 8. Decisions and open items for the reviewer / owner

1. **LOD2 trunk stub lengthening (judgement call, presentation only).** Not named in the packet; without it about two thirds
   of Sitka trees (edge + open forms) would show a floating crown at LOD2 whenever the engine crown base is above ~2.5 m, and
   LOD2 is what most trees draw at normal zoom (LOD0 / LOD1 are capped at 48 / 28 trees). The rule uses only engine H / D / B /
   R and the model's own geometry, touches only the impostor LOD's trunk instance matrix, and leaves `assetTreeTransforms`
   unchanged. If the owner prefers the raw stub, remove `impostorStubTransform` (one call site) and its test section C2.
2. **Form mapping is the packet's suggested art-variant mapping.** So about a third of Sitka trees anywhere in a rack use the
   edge model (facing the nearest boundary) and a third the open-grown model. A position-based rule (edge form only near the
   rack boundary) was considered and not used: the packet asks for no invented classes, and the variant mapping guarantees
   all three approved forms are drawn. Owner visual check recommended.
3. **Live appearance not verified.** Three.js lighting / tone mapping of the Pass 5 colour, the 0.45 cut-out under 4x
   anisotropy, and impostor scaling at far zoom have not been seen in a browser (the workshop report also lists this). The
   Pass 5 report notes the LOD2 shell looks smooth if seen close; LOD thresholds and budgets were left unchanged.
4. **Bundle size.** `geometry.js` grows by ~8.4 MB (impostor atlases). No load-time or GPU measurement was made.
5. **Oak inputs.** The oak is the approved pilot oak read from the workshop's archived identical copy, not the oak pass 2
   in progress. Integrating oak pass 2 later needs its own packet.

## Repair 1 (B1): Sitka deadwood gates on its own V2 textures

Bounded repair for independent-review finding **B1** only (review on `f16f2b7f`). Builder: Claude Opus 5.5 (claudeAgent),
high effort. One commit on top of `f16f2b7f6d2c1689c6b2bc6dd3fd781f40252ba2`. No generated payload byte changed. Evidence:
`/media/jer/Files/CCF/Verification/view25d-sitka-pass5-repair1.4gBspi/`.

**What changed**

- **Per-species V2 deadwood texture groups** (`createAssetPrimitives`). Each V2 species gets its own readiness group. Its keys
  are taken from the materials its `stump-fresh` / `snag` / `fallen-log` models actually sample. Each bark and cut-end
  material now records its keys in `userData.textureKeys`. The groups share CORE's decoded images, so each key is still
  decoded once. `attachImages` now skips a texture that already holds the same image, so nothing is uploaded twice.
  - Sitka: `cut-end`, `sitka-spruce-bark`, `sitka-spruce-bark-normal`.
  - Oak: `cut-end`, `sessile-oak-bark`, `sessile-oak-bark-normal`.
  - Beech: `cut-end`, `beech-bark`, `beech-bark-normal`.
  - No ground image (`sitka-floor*`, `sitka-rack-*`, `forest-floor`) and no TREES or PINE texture is in any group.
- **New asset API:**
  - `deadwoodTextureState(sp)`: `'pending' | 'ready' | 'failed' | 'none'`.
  - `deadwoodTextureStates`, `deadwoodTextureKeys` and the `whenDeadwoodTexturesReady[sp]` promises.
  - `diagnostics().v2Deadwood[sp]`: `{ state, error, textures }`.
  - `settled` and `whenReady` now also wait for these groups. CORE / TREES / PINE semantics are unchanged.
- **Stand build** (`buildStandScene`). `usesDeadwoodAsset` now needs only the species' own deadwood group to be `'ready'`. It
  no longer needs CORE.
  - **Pending:** a new `deadwoodHidden` branch draws nothing. Stumps and snags get invisible pick proxies (`stump-body:pick-proxy`
    and `snag:pick-proxy`, using `markProxy`). Logs, which are not pick targets, are skipped. No contact shadow is drawn.
    Deadwood positions and `maxTreeTopY` are still recorded.
  - **Diagnostics:** `counts.deadwoodPending` counts the hidden items, and `sitka.textureGroups.deadwood` reports Sitka's group.
  - Workshop pack precedence is unchanged: that branch is still checked first.
  - Asset objects without the new API keep the old CORE rule.
- **Adapter.** The scene key gains a `dwv2-<states>` segment. A pending group triggers the normal deduplicated
  `rebuildForReadiness` when it settles. `prepareInspection` also waits on pending deadwood groups.

**Behaviour**

- **First mounted frame (cold):** the Sitka stump, snag and log are hidden while their three V2 textures are pending. No
  `stump-body`, `stump-cap`, `snag`, `fallen-log` or `deadwood-branch` batch is drawn. Stumps and snags stay pickable through
  the proxies.
- **Ground held or failed:** V2 Sitka deadwood draws as soon as its own three images decode. This holds with one ground image
  stalled (CORE pending) and with TREES pending. When that ground image then fails (CORE `failed`), the deadwood stays on V2.
- **Genuine V2 deadwood texture failure:** that species' group becomes `'failed'` and its error is reported. Its stumps, snags
  and logs then take the explicit procedural fallback (`stump-body` / `stump-cap`, `snag`, `fallen-log`). The other species'
  groups are unaffected. Nothing falls back while a texture is only pending.
- **Workshop DEADWOOD pack:** once ready, it still replaces the V2 stump, snag and log (tested).
- **Also applies to oak and beech deadwood:** they use the same mechanism, so their stumps, snags and logs are also hidden
  rather than procedural while their own V2 textures are pending. The packet's no-flash rule was written for Sitka. Applying it
  per V2 species keeps one rule. Only that pending window changes.

**Tests**

- **U27 `test-sitka-pass5.mjs`: 30 → 38 assertions.** The mock `Image` now identifies each CORE image by the SHA-256 of its
  decoded bytes, so individual V2 or ground images can be held or failed. New section G covers:
  - the exact Sitka key set, with no ground key;
  - the cold first frame: no procedural deadwood batch, `deadwoodPending` 3, stump and snag proxies, zero rebuilds;
  - one ground image held, other images released: V2 deadwood drawn, CORE pending, TREES pending;
  - that ground image failing: still V2;
  - TREES settling afterwards: Pass 5 is drawn and deadwood stays V2;
  - the workshop pack becoming ready: precedence is unchanged;
  - only the Sitka V2 bark outstanding: Sitka deadwood is hidden while the oak and beech groups are ready;
  - the Sitka V2 bark failing: the explicit procedural fallback, with the oak and beech groups unaffected.

  The 30 existing U27 assertions are unchanged and pass.
- **U11 `test-workshop-readiness.mjs`: one assertion updated** (case A, every image held). It previously required the
  procedural stump, snag and log on the cold build, which is the flash B1 forbids. It now requires them hidden
  (`deadwoodPending` 3, no procedural batch). U11 still reports 15 assertions.
- **Negative control:** I ran a probe of the new section G against the unrepaired `f16f2b7f` runtime. In all three states
  (cold, one ground image held, that image failed) it draws `snag`, `stump-body`, `stump-cap`, `fallen-log` and
  `deadwood-branch`, with 0 V2 batches. The repaired runtime draws no procedural batch in any of the three, and 6 V2 batches
  once Sitka's own images decode. The probe file was deleted.

**Checks** (run in `Tools/MultiRackSitkaP1Lab`; `/usr/bin/dotnet` 8.0.133; Linux Node v26.15.0)

| # | Command | Result |
|---|---|---|
| 1 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --artifacts-path <evidence>/dotnet --disable-build-servers` | PASS, 0 warnings, 0 errors |
| 2 | `node build/2d-gate/module-graph.mjs` | PASS, 41 modules, acyclic |
| 3 | `python3 -I -B …/pack-trees.py --workshop <packet workshop root> --check` | exit 0, **10/10 PASS**. TREES reproducible at `25f3255fd2c8a73bf3b0e46d33b573e7ad0db217450add6f399c00ee39af4da4`. ASSET, GROUND, PINE, HEDGEROW, HEDGEBANK, DEADWOOD and REGEN **7/7 byte-identical** to their pins, with REGEN last. Every `geometry.js` hunk is above the first generated block (line 8482) |
| 4 | `node tests/view25d-slice/test-realistic-trees.mjs` | PASS, 25 assertions |
| 5 | `node tests/view25d-slice/test-sitka-pass5.mjs` | PASS, **38 assertions** (8 new B1 assertions) |
| 6 | `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <evidence>/slice` | **OVERALL: PASS (27 passed, 0 failed)**. U27 38, U11 15. The first run, before the U11 update, was 26/1 and is kept as `slice-run1-U11-before-test-update*` |
| 7 | `node tests/crop-turntable/turntable.test.mjs` | PASS, 47 checks |
| 8 | Known legacy failures (informative) | Same as base: `test-asset-geometry` 18 passes, then the same assertion. `test-asset-log-orientation` 3 passes, then the same `TypeError`. `test-mg-units` 4 of 119 failures (GR-U01, asset crowns, SP-U14, UC-U10) |
| 9 | `git diff --check`; `.p0ref` | clean. DLL `9a99f781…34b3` and provenance `556317ad…1324` unchanged |
| 10 | File fence / processes | Changed: `geometry.js`, `adapter.js`, `test-sitka-pass5.mjs`, `test-workshop-readiness.mjs` and this handoff folder. Nothing else (no `MultiRoutes.cs` or `csproj`). No build server, lab server or browser left running |

Not run (waived): REV-B3 / REV-B4 drivers, 2D selftest, full 2d-gate, Core.Tests, Phase1Save.Tests and Unity. No live browser
or GPU render: the cold-mount behaviour is verified with the mocked renderer and decoder only. The non-blocking review notes
(picking sweep, aggregate readiness timing) were deliberately left untouched.
