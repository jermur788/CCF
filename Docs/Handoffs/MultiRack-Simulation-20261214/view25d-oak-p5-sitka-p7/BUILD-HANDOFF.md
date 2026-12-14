# Stand view and Stand Inspection • Sessile oak P5 and Sitka spruce P7

Implemented on `feat/multi-2d-oak-p5-sitka-p7-assets-20261214` for review. No integration or main merge.

| Revision | Commit |
|---|---|
| Base | `3d5777d3fef1e70a89c59ba29d0dbd10b640d04d` |
| Context | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Code | `44087ecfe71e92de22ec48fc89141b5210ebad79` |

## Changes

Paths below are relative to `Tools/MultiRackSitkaP1Lab`. The docs commit adds this handoff and `routing-ledger.jsonl`.

- In `src/Ui/multi/map/view25d/assets/`, `pack-trees.py`, `trees-provenance.json` and `README.md` cover the two oak and three Sitka forms, one tier each. Each species shares four external PNGs, embedded once. The previous locked readers and content pins remain available.
- In the same view, `geometry.js` contains the regenerated TREES block and fits each trunk to its crown. `turntable.js` applies the same fit to solid, ghost, faded and outline copies. `tree-manifest.js` has a comment update only. Engine dimensions, saves, the V2 load fallback and the countryside surround module are unchanged.
- Under `tests/view25d-slice/`, the Linux runner uses the renamed `test-oak-pass5.mjs` and `test-sitka-pass7.mjs` suites and adds `test-oak-sitka-joints.mjs`. Updated `test-realistic-trees.mjs`, `test-beech-pass5.mjs`, `test-scots-pine-assets.mjs` and the readiness comment in `test-scots-pine-adapter-readiness.mjs`. Also updated `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` and `tests/view25d-tidy/test-tree-manifest.mjs`.

**Size.** `geometry.js` grew from 70,259,439 to 86,095,773 bytes (+15,836,334). TREES occupies 58,145,551 bytes. Each Sitka form now draws separate crown wood, adding one batch per drawn form.

**Display decisions.** Neither manifest supplies DBH. The packer measures the connected stem at 1.3 m, in Crown for open Sitka. Oak radius follows beech's mean-span convention. Sitka uses the supplied spray radius. Heights and bases come from the manifests. The two opaque meshes share a ring distinct from the lowest foliage. Independent matrices alone left gaps up to 20.794 m in extreme fixtures. Three.js relative morph targets extend the lower stem and blend its upper third to the crown width. The engine-driven matrices, open-oak stretch cap and crown-wood raycasts remain intact. Picking rays were repositioned to actual P5 branches and gaps.

## Fast verification

Evidence is in `<CCF>/Verification/view25d-oak-p5-sitka-p7-20261214/` outside Git. Tests used Linux Node v26.15.0 with `NODE_OPTIONS=--no-warnings`, .NET 8.0.133 and `python3 -I -B`.

| Check | Result |
|---|---|
| Workshop `sha256sum -c SHA256SUMS.txt` before and after | PASS oak 7/7, Sitka 8/8. All 162 timestamp, size and path records match. |
| Packer `--check` with both new workshops, carry-only, and locked pair against base files | PASS 13/13 in each mode. The locked check uses packed references. Original P4/P6 GLBs were unavailable. |
| Direct byte comparison with base | PASS 7/7 other generated blocks and all beech models, buffers, materials, PNGs and beech provenance. |
| Release UI build | PASS 0 warnings, 0 errors |
| Default-heap module graph | PASS 46 modules, no cycles, one module script |
| Hedgerow clearance and deblob | PASS 35/35 and 44/44. Zero protrusions. Woodland oak reaches 4.995 m against 6.87 m at layout height. Sitka is outside the hedgerow model set. |
| Tree manifest | PASS 22/22, all seven forms checked |
| Sitka U27 and oak U28 | PASS 20/20 and 25/25. Includes 16 outward edge trees, 113/113 off-axis bough hits, beech through a gap, transparency, native cutoffs, V2 fallback and cold-mount deadwood. |
| Stand Inspection U25 and beech U29 | PASS 89/89 and 30/30 |
| Stem continuity U31 | PASS 30/30 joint rings across five forms, including normal and extreme dimensions, hidden trees and inspection. Maximum gap 0.213 mm. Ghost and faded copies retained the correct weights. |
| Linux slice with `SKIP_DRIVE=1` | PASS 31/31. U31 adds one suite to the previous 30. Includes U16 isolation 41/41 and U18 realistic trees 29/29. |
| Scope, privacy and whitespace | PASS allowed paths only, no personal identifiers or host paths in changed text, clean `git diff --check` |
| P0 reference | PASS unchanged SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

## Reproduce

Use the workshop commands in `src/Ui/multi/map/view25d/assets/README.md` with `WORKSHOP_ROOT` pointing to the parent of both workshops. Run the following from the lab root with `EVIDENCE` set to an external verification directory.

```sh
export NODE_OPTIONS=--no-warnings
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:UseSharedCompilation=false -nodeReuse:false
node build/2d-gate/module-graph.mjs
node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs
node tests/view25d-hedgerows/test-hedgerow-deblob.mjs
node tests/view25d-tidy/test-tree-manifest.mjs
SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh "$EVIDENCE"
```

## NOT RUN

Browser drive, headless Chromium, GPU rendering, visual review, FPS, Core.Tests, Phase1Save.Tests, selftest.sh, full 2d-gate.sh, Unity and P0 rebuild were excluded. Render quality and performance remain unverified.

Integration advanced independently to `f3603b75d118be80a6f9a01297cd788d27a2c58a` with no changes from the base under the view or affected test directories. Verification covers the feature branch on the assigned base. Owner review, integration and dashboard sync remain outstanding.
