# Build handoff — view25d oak Pass 3, single-tier LOD0

| Item | Value |
|---|---|
| Task | `view25d-oak-pass3-single-lod0-20261212` |
| Branch | `feat/multi-2d-oak-pass3-single-lod0-20261212-v1` |
| Base (context commit) | `9986ea83a3b533ef6ac510b558f3c28fafe5506d` (= `origin/integration/2d-sim`, Stand-View Tidy-Up combine) |
| Code commit | `2649026c4562611c07df4800387992a72505c013` |
| `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched) |
| Builder | claudeAgent / claude-opus-5-5 / high |
| Source | the Sessile Oak Pass 3 workshop (`Sessile-Oak-Pass3-Workshop/`), read only |

## 1. What changed

The 2.5D stand view now draws the **sessile oak Pass 3** models. There is one LOD0 model per growth form, drawn at every zoom. It replaces oak Pass 2 R2.

- **interior (woodland-grown):** drawn for the art variants `mature` / `dominant` / `suppressed`.
- **open-grown / edge:** drawn for the key `sessile-oak:open:0`.

Only the two LOD0 GLBs are read. The workshop's LOD1, LOD2 and `exports/glb/master/` GLBs are never opened.

### Packer: `src/Ui/multi/map/view25d/assets/pack-trees.py`

- **New input `--oak-workshop <Sessile-Oak-Pass3-Workshop root>`.** The packer pins and verifies:
  - the two LOD0 GLBs;
  - the four shared 1024² textures;
  - `exports/asset-manifest.json`.
- **Manifest cross-check (`check_oak_manifest`).** It checks:
  - version, species and status;
  - the three materials: alpha mode, cutoff 0.45, sidedness and sampled image names;
  - the exact `forms.<form>.referenceDimensionsM` and seeds;
  - texture pins, 1024 px size and GLB image names;
  - each LOD0 entry: pin, bytes, nodes, triangles inside the 8k–12k budget, reference fields, 5 cm burial, `reimportCheck` PASS and `measuredAfterReimportM`.
- **Geometry check.** The parsed GLB geometry must match the reference within 2 mm: crown Y min = crown base, crown Y max = height, crown max radius = crown radius, trunk Y min = −0.05.
- **Shared oak textures.** The four oak textures are embedded once each and used by both forms and every oak instance. Every oak GLB embeds them byte-identically (`byteIdenticalToGlbImageIn: 2`). The oak leaf-atlas normal map `sessile-oak-foliage-normal` is now embedded and sampled by the oak leaf material, the same way beech does it.
- **Per-species carry, which replaces the shared Sitka/oak carry.**
  - Every workshop is now optional: `--workshop` (Sitka), `--beech-workshop`, `--oak-workshop`.
  - A species whose workshop is not given is carried over byte for byte. First its content digest is checked against its own pin in `CARRY_SHA256`.
  - The digest names every vertex or index buffer by kind plus the SHA-256 of its bytes, so it does not depend on blob offsets.
  - The Sitka and beech pins were **computed from the base block** before any change, so a matching digest proves those species are unchanged.
  - `SITKA_OAK_CARRY_SHA256` and `SITKA_OAK_LOD0_CARRY_SHA256` are retired.
  - `lod0_only()` now re-encodes the blob in sorted key order, so the output bytes are the same in every mode.

### `trees-provenance.json`, `README.md`

- Provenance has a new `sessileOakPass3` section. It replaces `sessileOakPass2`.
- The integration is recorded as **requested by the coordinator's task packet**. The workshop manifest still says `WORKSHOP CANDIDATE - awaiting owner visual approval; not integrated`. No owner approval is claimed anywhere: `integration.ownerVisualApproval` reads "not recorded by the workshop or by this packer".
- The README describes the Pass 3 oak, the per-species carry and the new commands.

### `geometry.js` (code area only; every edit outside the generated block is a comment or a diagnostics line)

- **REV-F02.** The two remaining oak open-form diagnostics lines now read the open-grown variant from the tree manifest:
  - the build `oakDiag.openRule.variant`;
  - the asset diagnostics `trees.oak.openVariant`.

  Both use `treeManifest().variantForForm(OAK_SPECIES_ID, 'open')` instead of `OAK_OPEN_VARIANT`. `adapter.js` was **not** changed.
- **Oak `draws` label.** It now comes from the tree manifest (`passLabel`), so it reads `pass3`. Before, `pass2` was hard-coded.
- **Comments** updated for Pass 3: 5 cm burial, no crown shell, and the hedgerow-fit numbers.

### `tree-manifest.js`

- One small lookup added: `passLabel(speciesId)` returns `'pass<N>'`, or `null` when there is no block.

### Tests (allowed paths only)

- **U28:** `test-oak-pass2.mjs` was replaced by `test-oak-pass3.mjs` (26 assertions). The runner's U28 line was updated.
- **Updated for the swap:**
  - Texture count 9 → 10 in U06, U27 and U29.
  - The pinned oak Pass 2 model digests were replaced by the Pass 3 digests in U27 and U29.
  - Oak `pass3` label, and the oak leaf material now has its own normal map (U29).
  - Oak references, triangles and sources in U18, plus one new oak-material assertion.
  - Oak `pass` 3, no revision and `passLabel` in the tree-manifest suite.
  - Hedgerow oak reference height 20 m and `crownFitXZ` = 1.
- **New audit script:** `tests/view25d-oak-pass3/check-oak-pass3-byte-identity.py`.

### Untouched

- `adapter.js`, `surround.js`, `turntable.js` and `overlays/**`
- every other generated block
- every other asset file
- `src/Core`, `wwwroot`, `multi.html` / `multi.css`, `Assets/**`, `Docs/Project/**` and `.p0ref`

The module count is still 44.

## 2. Packed oak LOD0 models

| Key(s) | File (relative to the workshop root) | Bytes | Triangles (Trunk + Crown) | SHA-256 |
|---|---|---:|---:|---|
| `sessile-oak:{mature,dominant,suppressed}:0` | `exports/glb/sessile-oak-interior-lod0.glb` | 4,028,328 | 10,600 (492 + 10,108) | `ce11bcdbda1096f497d675e578129f5a92ea2200225d819e476e4b8430c7b2e1` |
| `sessile-oak:open:0` | `exports/glb/sessile-oak-open-lod0.glb` | 4,021,304 | 10,600 (420 + 10,180) | `cde68c56b865f4dfe7255a77231e7911fc60f2eb4bccebf6aa311ff85cfd7368` |

Reference dimensions, exactly as in the workshop manifest (height / DBH / crown base / crown radius, metres):
- interior: 20.0 / 0.43 / 7.0 / 4.7
- open: 17.5 / 0.62 / 2.8 / 7.0

The packed geometry envelope equals these numbers. The trunk is buried at −0.05 m.

Embedded oak textures (one copy each):

| Key | File | Bytes |
|---|---|---:|
| `sessile-oak-bark` | `exports/textures/oak_bark_albedo_1k.jpg` | 433,595 |
| `sessile-oak-bark-normal` | `exports/textures/oak_bark_nor_gl_1k.jpg` | 996,746 |
| `sessile-oak-foliage` | `exports/textures/oak_foliage_albedo_1k.png` | 897,629 |
| `sessile-oak-foliage-normal` | `exports/textures/oak_foliage_normal_1k.png` | 975,895 |

TREES block size:

| | Base | Head |
|---|---:|---:|
| Block bytes | 10,885,532 | 13,082,674 |
| Block SHA-256 | — | `9c17b443…` |
| Binary blob bytes | 2,450,788 | 2,295,124 |
| Embedded texture bytes | 5,674,207 | 7,474,624 |

## 3. Workshop checksums (read only)

- Manifest `exports/asset-manifest.json`: `891020768ca33568c32917ec8fc6bd5ea0b6bd9ab2d4175cbc3af83ecca6638a`.
- `cd exports && sha256sum -c SHA256SUMS.txt`: **13 / 13 OK**, both before and after the work.
- A SHA-256 of **every file in the workshop (348 files)** was taken before and after. The two lists are **identical**. Nothing in the workshop was modified, moved or deleted.

## 4. Verification (Linux, run in the worktree)

Environment: dotnet 8.0.134 from `~/.dotnet`; Linux node v22.22.1 with `NODE_OPTIONS=--no-warnings`.

| # | Check | Result |
|---|---|---|
| 1 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:UseSharedCompilation=false` | **0 Warning(s), 0 Error(s)** |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS**: 44 modules, acyclic, 1 module script tag |
| 3a | `pack-trees.py --oak-workshop <root> --check` (oak rebuilt; Sitka and beech carried) | **13 / 13 CHECK PASS**: 3 species content digests; TREES block reproducible; provenance matches; ASSET, GROUND, PINE, HEDGEROW, HEDGEBANK, DEADWOOD and REGEN byte-identical to their pins; block order |
| 3b | `pack-trees.py --check` (all three species carried) | **13 / 13 CHECK PASS** |
| 3c | Packer run twice with `--oak-workshop` | identical `geometry.js` and `trees-provenance.json` SHA-256 |
| 3d | Carry-only run | identical `geometry.js`; provenance differs only in the ignored `manifestAtGeneration` key |
| 3e | `tests/view25d-oak-pass3/check-oak-pass3-byte-identity.py 9986ea83 --worktree` | **OVERALL PASS** (details in §5) |
| 4a | `tests/view25d-tidy/test-tree-manifest.mjs` | **PASS, 21 assertions** (base: 20) |
| 4b | `tests/view25d-tidy/test-overlay-seam.mjs` | **PASS, 17** |
| 4c | `tests/view25d-tidy/test-scene-material-guard.mjs` (post-teardown guard) | **PASS, 7** |
| 4d | `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | **PASS, 35** |
| 4e | `tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | **PASS, 44** |
| 4f | `tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | **18 passed, 0 failed** |
| 4g | `SKIP_DRIVE=1 tests/view25d-slice/run-view25d-slice-linux.sh <evidence>/slice` | **OVERALL PASS 30 / 30**. Includes U18 realistic trees (28), U27 Sitka (32), **U28 oak Pass 3 (26)**, U29 beech Pass 3 (24), U30 material reuse (17) and U06 pine adapter readiness (27) |
| 4h | Extra: `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | **44 checks PASS** |
| 4i | Extra: mutation probes on U28, each reverted afterwards (byte-compared) | **3 / 3 caught**: REV-F02 line reverted to the constant; `passLabel` broken; adjoining-racks rule broken (every edge treated as exposed) |
| 5 | `git diff --check 9986ea83` | clean |
| 5 | `.p0ref/SitkaLab.Core.dll` | `9a99f781…e1934b3`, unchanged |
| 5 | File fence: `git diff --name-only 9986ea83..HEAD` | 14 code / test paths in the code commit, plus the 2 handoff files in the docs commit. All are allowed: `view25d/assets/**`, `view25d/geometry.js`, `view25d/tree-manifest.js`, `tests/view25d-*` and this handoff folder |
| 5 | Privacy grep of the diff (the packet's personal-name and host-path patterns) | Only hit: a test regex that **asserts** no host path appears in the provenance. The beech suite already uses the same pattern. |

Baseline before any edit (same commands, at base): every suite listed in 4a–4g passed. The slice runner was 30 / 30, with U28 being the Pass 2 suite (23).

Not run, as the packet says: Edge / Chromium drivers, Core.Tests, Phase1Save.Tests, Demo1Rectangular.Tests, `selftest.sh`, the full `2d-gate.sh`, and Unity.

## 5. Byte-identity audit (vs `9986ea83`)

- **Generated blocks: same SHA-256.** ASSET, GROUND, PINE, HEDGEROW, HEDGEBANK, DEADWOOD, REGEN and PATHS-ROAD all match. Only TREES differs, and only because of the oak.
- **Asset and vendor files.** All 18 other files under `view25d/assets/` and all 5 under `vendor/` have identical git blobs. Only `pack-trees.py`, `README.md` and `trees-provenance.json` were edited, on purpose.
- **TREES content digests, per species:**
  - Sitka spruce: `510169b4…5858fd`, equal at base and head.
  - European beech: `173c9477…28de6c`, equal at base and head.
  - Sessile oak: `3b33cade…` → `9e22815a…`, the deliberate change.
- **Decoded model digests** (the same function U27, U28 and U29 use). All 3 Sitka and all 3 beech models are equal at base and head. Only the 4 oak keys changed.

## 6. Requirements → evidence

| Requirement | Where it is shown |
|---|---|
| LOD0 of both forms, drawn at every zoom; no LOD1 / LOD2 / master | U28 A and C; U18; packer `OAK_NOT_PACKED`; `treeLods [0]` |
| Other species and blocks byte-identical | §5; packer `--check` |
| Four oak textures shared once | U28 A ("embedded ONCE") and D (one bark, one limb and one leaf material over exactly 4 texture objects for both forms and all variants) |
| Reproducible packing | §4 3a–3d |
| Exact manifest references in the packed metadata and tree manifest; zero `adapter.js` sizing edits | U28 A; tree-manifest suite; `adapter.js` not in the diff |
| Separate Trunk / Crown, sized only from engine height, DBH, crown radius and crown base | U28 B (`assertTreeTransform` max error < 1e-5 with the Pass 3 reference) |
| Adjoining-racks interior rule | U28 B2; mutation probe 3 |
| Hedgerow oak clearance rule | hedgerow suite (envelope ≥ decoded reach; oak `crownFitXZ` = 1) |
| REV-F02 | U28 B ("REV-F02 …"); mutation probe 1 |
| 0.45 cut-out and matte (Lambert) shading; no change to global lighting | U28 E (Crown Transparency restores alphaTest 0.45); scene lighting code untouched |
| Cold-mount deadwood guard | U28 D (oak stump, snag and log on V2 textures while 10 TREES images are held) |
| Wave 2 material reuse; overlay seam; picking; badges; diagnostics | U30, overlay-seam, U28 E / E2, U21, wave2 suite |

## 7. Unverified items and deviations

1. **No owner visual approval is recorded for oak Pass 3.** The workshop says "awaiting owner visual approval". The integration happened because the task packet asked for it, and the repository says exactly that.
2. **Rendering is not verified.** Nothing was checked in a browser, on a GPU or at frame rate: look, matte shading, alpha solidity at distance, the newly sampled oak leaf-atlas normal map, or the hedgerow look. Each LOD0 is 10,600 triangles, drawn at every zoom.
3. **Rebuild modes not exercised for Sitka and beech.** `--workshop` and `--beech-workshop` were not run, because neither workshop is on this host. Those species were carried and verified against pins computed from the base block. If either workshop is supplied, the rebuild must reproduce the same pin, but that path was not run.
4. **The packer restructure goes beyond a minimal edit.** It was needed because the old packer *required* `--beech-workshop`, and the beech workshop is absent. A per-species, offset-independent carry was the cleanest way to keep beech and Sitka byte-identical and the packer reproducible.
5. **One more TREES image.** The oak leaf-atlas normal map is now embedded and sampled, so the TREES readiness group has 10 images instead of 9. Tests that count images were updated.
6. **REV-F02 source document not found.** No Tidy-Up review document containing "REV-F02" exists in `Docs/Handoffs/` on the base. I identified the two lines by inspection: they were the only oak open-form diagnostics lines still reading `OAK_OPEN_VARIANT`. `openEdgeMinM` still reports the geometry.js display-rule constant `OAK_OPEN_EDGE_MIN_M`. That is rule data, not manifest data, so it was left as is.
7. **One stale comment.** `adapter.js` (line about "Sessile oak Pass 2 build diagnostics") was not edited, because the packet only allows a REV-F02-driven change there and none was needed.
8. **U28 was renamed.** `tests/view25d-slice/test-oak-pass2.mjs` was replaced by `test-oak-pass3.mjs`. Only the Linux runner referenced the old name.

Evidence logs are outside the repository, in the task's evidence folder (base and head suite logs, packer runs and checks, the audit, workshop checksum lists before and after, and the mutation logs).
