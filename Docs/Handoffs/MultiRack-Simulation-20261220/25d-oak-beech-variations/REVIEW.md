# Independent review: 14 oak and beech forms in the 2.5D stand view

Independent Reviewer • Claude Opus 5.5, high effort, fast mode • 20 December 2026 • read-only on the work under review

- Branch reviewed: `feat/multi-2d-25d-oak-beech-variations-20261220`
- Commit reviewed: `27cbacf2d602c12a3dbf636df192e7e4ca33b820`
- Base: `282328326b3c2ec7479ec8c3f38f3c027c848761` (`origin/integration/2d-sim`)
- The review changed nothing in the work under review. This file and one ledger line are the only additions, on `review/multi-2d-25d-oak-beech-variations-20261220`.

## Verdict

No blocking findings. All four requirements are met on this commit. I read the full diff, injected two faults, reran the key suites and the browser driver, and looked at every screenshot. One test outside the fence that passed before now fails, but only because it hard-codes the list of generated blocks. With that list updated locally, Sitka behaviour is unchanged (N-1). It needs a one-line follow-up when this branch is integrated.

## What I read

The full diff of 23 paths. The main focus areas were:

- **`fbx_binary.py`**. The one new branch skips only `OP` connections from a Texture to a Material on `DiffuseColor`, `TransparencyFactor` or `NormalMap`. Before this change, any `OP` connection raised `FbxError`. Sitka FBXs have none, so they read exactly as before. The `and` chain short-circuits on `c[1][0] == 'OP'`, so `OO` connections never trigger the extra object lookups. Any other `OP` connection still raises an error.
- **`pack-sitka-forms.py`**. `build_primitive` gained an optional `materials=MATERIALS` parameter. The Sitka call sites pass nothing, so Sitka output does not change. `--check` regenerates the Sitka block and confirms this (below).
- **Texture deduplication**. The new packs contain mesh data only. `loadPack(name, {}, …, meshBytes)` checks the length of the mesh-only response. Materials sample `treesTextures`, which come from the existing `sessile-oak.bin` and `beech.bin`. Before sharing, the packer checks that each of the 8 source PNGs at art commit `81f36cf9` matches the bytes at its offset in the existing species pack, that its hash appears in the provenance document, and that its hash is in the generated texture line. The deduplication is real: each species' four maps ship once, in the Pass 5 pack the hedges already need. The forms do depend on those packs. `installBroadleaf` requires the species in `treesSpecies`, and `modelFor` and `livingDrawSource` require `treesState === 'ready'`. If a species pack fails, that species falls back to its previous display.
- **Variant assignment** (`pickBroadleafForm`). This is a line-by-line match of Unity `RackBroadleafForms.Pick`/`Shows` at `81f36cf9`. Both use the same hash input (`id + "/form"`). Bit 16 picks between the Habitat and Crop pairs. Habitat takes precedence over Crop. Unmarked shares are 30/25/17/16/12 in the order CropA, CropB, Forked, Swept, Wolf. A short Wolf wraps to CropA, the next entry in Unity's circular list. `PL-` IDs are excluded, as Unity does. In Core these are *promoted* planted stems (`Phase2Annual.cs:571`), not juveniles, so the 2.5D view keeps their earlier display, matching 3D. The function reads only `speciesId`, `treeId`, `isHabitat`, `isCrop` and `heightM`, all existing MapFrame fields. It does no forestry calculation. Wolf thresholds are in metres on the engine `heightM`: oak `>= 8.5`, beech `>= 5`. A missing height never produces Wolf. The threshold is a fixed approximation of Unity's `Readable()` paint check, as the packet approved.
- **Fallbacks and leaks**. A failed form pack goes through `deferPack` (optional list) and keeps Pass 5 for that species only. The new `unitFormCrown` lives in `geometries`, which `createSharedPrimitives` disposes. Broadleaf geometries are cleared in `dispose`. Broadleaf materials are in `allMaterials`.
- **Provenance**. `broadleaf-forms-provenance.json` `source` is cut verbatim from the pinned `PROVENANCE-AND-LICENCES.md` by the packer, and `--check` fails if it drifts. The handoff says "Commercial clearance for these files is not established. It remains an owner decision." The word "commercial-safe" appears nowhere.

## What I ran (verbatim results)

Environment: Linux, Node v22.22.1, .NET SDK 8.0.134 selected by `global.json` `latestPatch`, Chromium `/usr/bin/chromium-browser`, `CCF_ANGLE=gl`, `NODE_OPTIONS=--no-warnings`. The reference DLL was copied in untracked (SHA-256 `9a99f781…34b3`, verified). Servers used the harness's own ephemeral ports. Every browser and server I started was closed, and none of mine remain.

```text
$ timeout 180s dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
    0 Warning(s)
    0 Error(s)

$ node tests/view25d-oak-beech-variations/test-broadleaf-forms.mjs
PASS missing oak pack preserves Pass 5 oak and all beech forms
BROADLEAF-NODE PASS: 26 checks

$ python3 -I -B src/Ui/multi/map/view25d/assets/pack-sitka-forms.py --check
CHECK geometry.js SITKAFORMS block and packs/sitkaforms.bin reproducible: PASS
CHECK sitka-forms-provenance.json matches (python/zlib/workshop cross-check ignored): PASS

$ python3 Tools/MultiRackSitkaP1Lab/tests/view25d-tidy/check-payload-byte-identity.py 2823283… HEAD --broadleaf-forms
PASS 12 existing packs and original manifest entries, changed []
PASS compared assets/ + vendor/ files: 28 at base, 28 at HEAD, all git blobs equal: True
BYTE-IDENTITY PASS: 10 payload blocks, 72 embedded items compared (base 28232832 vs HEAD)

$ node tests/view25d-oak-beech-variations/drive-broadleaf-forms-browser.mjs <scratch> --screenshots <scratch>/shots
INFO after 1920x1080 gpu="ANGLE (Intel, Mesa Intel(R) UHD Graphics 630 (CFL GT2), OpenGL ES 3.2)" angle=gl packs=78051841 B … calls=85 tris=6216226 geometries=83 textures=88 programs=21 frameMedianMs=75 sitka=sitka-forms
INFO after 1280x720 … calls=85 tris=6216226 geometries=83 textures=88 programs=21 frameMedianMs=62.4 sitka=sitka-forms
BROADLEAF-FORMS-BROWSER PASS (after): 18 passed, 0 failed

$ node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs
HEDGEROW-HAWTHORN-OAK-BEECH PASS: 36 assertions
$ node tests/view25d-tidy/test-tree-manifest.mjs
TREE-MANIFEST PASS: 22 assertions
$ node tests/view25d-management-graphics/test-mg-units.mjs
MG-UNITS PASS: 127 assertions
$ node tests/view25d-slice/test-workshop-payload.mjs        -> WORKSHOP-PAYLOAD PASS: 35 assertions
$ node tests/view25d-slice/test-hedgerow-foundation.mjs     -> HEDGEROW-FOUNDATION PASS: 259 assertions
$ node tests/view25d-slice/test-paths-road-assets.mjs       -> PATHS-ROAD-ASSETS PASS: 27 assertions
$ node tests/view25d-tidy/test-overlay-seam.mjs             -> OVERLAY-SEAM PASS: 17 assertions

Repository checks (root):
git diff --check 2823283..27cbacf2           -> clean
fence regex (view25d/, tests/view25d-oak-beech-variations|tidy/, handoff folder) -> 0 outside, 23 paths
privacy grep (+lines, commit identities/messages, strings of added .bin/.png; home paths, login) -> only the numeric
  binary coincidence the builder already disclosed; commit identity is the generic agent identity
```

### Fault injection (each reverted with `git checkout --`, tree clean afterwards)

1. **Wolf guard removed.** `return item.heightM >= (oak ? 8.5 : 5) ? 'wolf' : 'crop_a';` was replaced with `return 'wolf';` in `geometry.js`. The node suite then failed: `AssertionError [ERR_ASSERTION]: sessile-oak exact wolf boundary, below and missing height`. **Caught.**
2. **Oak foliage cutoff changed.** In the OAKFORMS meta, `"sessile-oak-foliage":{…"alphaCutoff":0.5…}` was changed to 0.45. The node suite failed (`shared materials, vertex tint, double-sided cutouts and one morph texture per form`), and `pack-broadleaf-forms.py --check` failed (`ValueError: Stale geometry.js`). **Caught twice.**

The browser driver independently checks the wolf height limits on every oak and beech in the seeded mixed stand. It also checks 28 trunk and crown picks, all 14 wood and leaf instanced draws, stable GPU counts over 5 rebuilds, 2 real year advances and 4 stand switches, and a teardown that leaves zero geometries, textures and form materials.

### Visual check

I looked at the mixed stand at 1920 × 1080 and the six specimen close-ups from my own run. These were fresh renders, not the committed images. All forms stand upright, sit on the ground with root flares on the terrain, and match their mixed-stand neighbours in scale. Foliage cut-outs are clean, with no rectangular card edges. Each form is distinct: the Oak Wolf has a low, heavy crown on a short bole; the Oak Habitat cavity has a visible wound and a dead side limb; the Beech Forked has a clear twin stem; the Beech rot-fungi has a bracket on its smooth grey bole. Crop and Habitat ground rings sit around the right trees. Hedgerow oaks and beeches still use their Pass 5 models, and no hedge protrudes. The committed screenshots match.

## Findings

### N-1: NOTE: an existing Sitka node test now fails on a hard-coded list of generated blocks

`tests/view25d-sitka-variations/test-forms-node.mjs` passes at the base (`SITKA-FORMS-NODE PASS: 15 assertions`) and fails at this commit:

```text
AssertionError [ERR_ASSERTION]: every other generated payload block is byte-identical to the base; SITKAFORMS sits after TREES and REGEN stays last
```

The assertion (line 66–68) compares the exact block-name list `['ASSET','GROUND','PINE','TREES','SITKAFORMS','HEDGEROW','HEDGEBANK','DEADWOOD','REGEN']`, and this commit adds `OAKFORMS` and `BEECHFORMS` before `HEDGEROW`. All the byte hashes in that assertion still match. When I changed the expected list locally to include the two new blocks, the full test passed (`SITKA-FORMS-NODE PASS: 15 assertions`, including "without the SITKAFORMS pack living Sitka keeps the Pass 7 models"). So Sitka behaviour is intact, but the test stops at line 68 and its later Sitka checks no longer run.

Not blocking: the test sits outside the builder's fence, it is not in `build/2d-gate`, it fails when nothing is wrong rather than passing when something is, and the builder disclosed it. It should get a one-line fix in the integration follow-up.

Reproduce from `Tools/MultiRackSitkaP1Lab`: `NODE_OPTIONS=--no-warnings node tests/view25d-sitka-variations/test-forms-node.mjs`.

### N-2: NOTE: other view25d slice tests were already failing at the base

These tests fail at **both** the base and this commit, so this change did not cause them: `view25d-assets/test-asset-geometry.mjs`, `view25d-slice/test-realistic-trees.mjs`, `view25d-slice/test-sitka-pass7.mjs` and `view25d-slice/test-scots-pine-assets.mjs` (same assertion at both commits), plus `view25d-slice/test-oak-pass5.mjs` and `view25d-slice/test-beech-pass5.mjs`. The last two now stop earlier, at the Pass 5 exposed-boundary assertions, because forms intentionally replace the open-grown Pass 5 form, as Sitka's do. These tests need a separate refresh. Reproduce with `node <test>` in a base worktree and at this commit.

### N-3: NOTE: smaller points, no action required for integration

- **Picking**. The crown pick volume is a solid icosahedron over the inner 80% of crown radius and the scaled leaf height. Outer branches are picked by the wood raycast. Leaves alone in the outer 20% are not a pick target. The browser driver's 28 picks all hit, so this is a precision trade-off, not a defect.
- **Oak crown wood brightness**. The oak forms put crown wood on the `sessile-oak-bark` material (daylight balance 1.10, packed tint 1.1). Pass 5 drew boughs with the `sessile-oak-branch` balance (2.10). Oak branches may look darker than in Pass 5. This is for the owner's visual review.
- **Late form-pack arrival**. If a form pack arrives through `addPack` before that species' Pass 5 models are installed, `installBroadleaf` returns without retrying until the next remount. `sessile-oak` and `beech` are always in `standPacks`, so this is unreachable in practice.
- **Byte-identity tool**. `--broadleaf-forms` drops `fbx_binary.py` and `pack-sitka-forms.py` from the blob comparison. The Sitka packer `--check` still proves the Sitka output reproducible, so nothing goes unchecked. The default strict mode is unchanged.
- **Wolf readability**. Unity's `Readable()` checks the paint height of every unmarked form. The 2.5D view applies only the two fixed Wolf thresholds. The packet approves this, and Unity's own comment says only Wolf is affected at walk heights.

## Not verified

No Unity, Core.Tests, Phase1.Save.Tests, selftest or full 2D gate. I did not rerun the Release solution build, the module graph or the hover suite (UC-11c/UC-07i). The builder and coordinator reported those on this commit, and nothing I found suggested a reason to doubt them. Timings come from one run on a loaded Intel UHD 630 and are indicative only.

INTEGRATION DECISION: APPROVE
