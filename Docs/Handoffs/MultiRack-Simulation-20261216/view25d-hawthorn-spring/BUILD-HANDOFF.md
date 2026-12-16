# Spring blossom Hawthorn in the angled stand view

The feature branch is `feat/multi-2d-hawthorn-spring-20261216`. Its live integration base was `6c3d040bc8c81cd3b594422eba4d4c0901bc0a56`. The tested product commit is `77f63c50b7f77f4c5b15cb2f32947be98e44f65a`. The project context commit was `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`.

## What ships

The three Spring models share one 1024 px bark PNG and one 1024 px blossom and foliage PNG. Each has one interactive tier with separate Trunk and Crown meshes, a ground origin of zero and vertex-colour shading. The opaque two-sided crown uses a 0.45 alpha cutoff with alpha-to-coverage on the antialiased renderer. The existing per-camera instance culling still applies. Summer and Autumn remain future seasonal slots. No inactive maps or lower tiers are embedded.

| Runtime model | Spring variant | Height (m) | Reference crown width (m) | Maximum plan radius rounded up (m) | Triangles |
|---|---|---:|---:|---:|---:|
| hawthorn-01 | a | 5.78 | 4.679 | 3.05 | 13,818 |
| hawthorn-02 | b | 6.27 | 5.131 | 3.46 | 13,818 |
| hawthorn-03 | gnarled_c | 5.09 | 7.090 | 4.47 | 13,902 |

The display layout uses twice the 95th percentile of crown vertex radii for reference width and the maximum reach for clearance. The spreading form gets 0.5 m of extra room on bends. Where stones turn across a joint or cap, stems move along the module centreline to a clear section, subject to rack and road clearance. The renderer reuses the established stand ground height. There are no changes to simulation, selection, save data or the shared engine.

## Provenance and reproducibility

All ten workshop checksums passed before packing and again after the build. The read-only seasonal manifest digest is `47f43e033faef520f614262ca215208989ab99de48b615c6951e3be174cb0faa`. From the lab directory, set `SEASONAL` to the seasonal directory or its exports directory and use the following checks.

```sh
python3 -I -B src/Ui/multi/map/view25d/assets/pack-hedgerow.py --workshop "$SEASONAL" --check
python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --check
node build/2d-gate/module-graph.mjs
SKIP_DRIVE=1 NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh "$EVIDENCE"
node tests/view25d-hedgerows/test-hedgerow-deblob.mjs
node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs
node tests/view25d-tidy/test-tree-manifest.mjs
```

Both deterministic packer checks passed. In-memory one-byte mutations of the manifest, variant B and the blossom atlas were each rejected. HEDGEROW grew from 2,863,586 to 6,511,637 bytes. Its new SHA-256 is `7d9b7d1a004f5d1bc5c44055e5d831ba1ab02e80f447dd470f4c2417d75bea94`. The file `assets/hedgerow-provenance.json` is a historical record of the retired Pass 2 trees. The current pin is in the tree packer and tests. The owner authorised the narrow Hawthorn lookup and material edit outside the generated block. Direct byte comparisons to the base passed for ASSET, GROUND, PINE, TREES, HEDGEBANK, DEADWOOD and REGEN. The Pass 2 bank digest remains `f6ebdc6f2014ec06dddd25367addddb222251fdeab22d401c52a5b148766ebcf`. The host warned that the full geometry module is 86.37 MB, above its recommended 50 MB.

## Verification

- Release builds of the base and candidate passed with zero warnings and errors. SDK 8.0.134 satisfied the pinned 8.0.133 latest-patch policy. The sparse checkout used external build outputs, an external MSBuild targets file for two exact base source blobs and the existing read-only reference DLL. Its SHA-256 remained `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.
- Linux Node 22.20.0 passed the default-heap graph check with 46 reachable modules, no cycle and one module script. The page retains `style-src 'self'`. All 31 slice suites passed on the product commit, including 238 bank assertions. A test-only follow-up at `bdcb14bc4b1910f3ad0240ae05a1eacaeb6fcafb` added the captured Builder layout and stem spacing checks. The expanded bank suite passed 257 assertions and the full Linux slice rerun passed 31 of 31 suites. Separate hedgerow tests passed 44 and 34 assertions, and the tree manifest passed 22.
- The nine committed layouts, including the captured Builder anchors, passed 2,221,696 nearby stem and stone face checks across flat and sloped samples. The test applies the drawn instance matrices and bend correction, then checks triangle intersections on the stone band of the locked atlas. Soil penetration is intentional. This samples the supported layouts and does not guarantee every possible terrain.
- In the 60 × 80 m Builder woodland, 58 of 58 boundary trees aligned with bank centrelines. The 552 modules left the gateway open. The closest Spring crown envelope cleared the rack boundary by 1.387 m and the road edge by 0.024 m. The existing irregular slope case can bury a bank foot by 0.701 m. This known bank limitation remains outside the tree change.
- The product diff contains seven permitted files. The handoff adds two records. The whitespace and privacy checks passed.

## Headless browser results

Headless Chromium in Edge used the Intel UHD 630 through ANGLE D3D11 on `/multi?unlock=builder`. The paired sessions used matching cameras, the same Builder anchors, the T shortcut and a middle click on a stand tree. All three Spring variants reached crown draw submission in every view at both sizes. All eight candidate views had zero page, console, WebGL, CSP and network errors and zero horizontal overflow. The close views show cream blossom against fresh foliage. Shrubs hide the bases of the trunks, and at fit scale the flowers read as pale highlights. The geometry checks establish stone clearance.

Each row compares base to candidate. Times cover 15 frames per view including synchronous one-pixel GPU readback. Heap is JavaScript memory after forced collection. These samples include system load and do not measure interactive frame rate or total GPU memory.

| Size | View | Median ms | P95 ms | Draw calls | Heap MiB |
|---|---|---:|---:|---:|---:|
| 1920 × 1080 | Normal | 204.6 → 204.3 | 223.9 → 207.5 | 71 → 68 | 104.51 → 107.17 |
| 1920 × 1080 | Close | 191.6 → 202.8 | 206.4 → 215.8 | 59 → 59 | 104.56 → 107.17 |
| 1920 × 1080 | Overhead | 232.4 → 232.4 | 245.0 → 235.3 | 70 → 68 | 104.59 → 107.23 |
| 1920 × 1080 | Stand Inspection | 189.8 → 194.7 | 194.4 → 208.6 | 423 → 423 | 110.59 → 114.02 |
| 1280 × 720 | Normal | 187.0 → 177.4 | 192.6 → 188.1 | 71 → 68 | 103.40 → 106.88 |
| 1280 × 720 | Close | 172.7 → 170.4 | 187.7 → 182.7 | 59 → 59 | 103.44 → 106.92 |
| 1280 × 720 | Overhead | 189.1 → 189.3 | 195.6 → 198.4 | 70 → 68 | 103.50 → 106.98 |
| 1280 × 720 | Stand Inspection | 170.5 → 174.5 | 181.6 → 185.4 | 425 → 425 | 109.96 → 113.70 |

Normal renderer resource counts fell from 68 to 62 geometries and from 41 to 40 textures. The complete hedgerow tree layer grew from 1,784,274 to 2,427,748 triangles before culling. The largest median increase was 11.2 ms at 1080p close zoom. The external evidence manifest covers 46 artifacts and has SHA-256 `0957b1021a0ca080ac2c6283737a601b3c06d52509fbcbaceba51d60f7e3d3b9`.

## Routing and review

| Role | Requested | Selected | Resolved | Executed | Thread ID |
|---|---|---|---|---|---|
| worktree coordinator | claude-opus-5-5 / medium | claude-opus-5-5 / medium | claude-opus-5-5 / medium | claude-opus-5-5 / low | `thread:delegated-task:command%3Amcp%3A16b456ca-8296-4ef2-aab1-8c4229e76166%3Adelegate-task%3A97367b99-18d8-4fa5-a86d-845d3615dca7` |
| preflight verification | gpt-6.3-astra / medium | gpt-6.3-astra / medium | gpt-6.3-astra / medium | gpt-6.3-astra / medium | `thread:delegated-task:command%3Amcp%3A16b456ca-8296-4ef2-aab1-8c4229e76166%3Adelegate-task%3A87dbd3cd-8b81-400f-bf02-fdd94d5d1be1` |
| primary builder | gpt-6.3-astra / high | gpt-6.3-astra / high | gpt-6.3-astra / high | gpt-6.3-astra / high | `e90d6c64-f1d4-4891-a039-7de42e18e673` |
| first independent review | claude-opus-5-5 / high | claude-opus-5-5 / high | claude-opus-5-5 / high | claude-opus-5-5 / low | `thread:delegated-task:command%3Amcp%3A16b456ca-8296-4ef2-aab1-8c4229e76166%3Adelegate-task%3A7a4be6b9-a219-406a-9b0e-5006e025213d` |
| Gemini review attempt | gemini-4-neon / high | gemini-4-neon / high | gemini-4-neon / high | gemini-4-neon-high / high | `thread:delegated-task:command%3Amcp%3A74d4c775-2698-4990-a960-3ca5d61ceffb%3Adelegate-task%3A9a8421bf-8d74-4a8c-8e84-2c9a54f89378` |
| alternate Opus review attempt | claude-opus-5-5 / high | claude-opus-5-5 / high | claude-opus-5-5 / high | unconfirmed / unconfirmed | `thread:delegated-task:command%3Amcp%3A74d4c775-2698-4990-a960-3ca5d61ceffb%3Adelegate-task%3A0d3a0331-8211-440b-94f9-ae8f0bee00fb` |
| final independent review | claude-opus-5-5 / high | claude-opus-5-5 / high | claude-opus-5-5 / high | claude-opus-5-5 / low | `thread:delegated-task:command%3Amcp%3A74d4c775-2698-4990-a960-3ca5d61ceffb%3Adelegate-task%3A16dc84d6-64c3-4d94-acd8-5b70bec83808` |
| release coordinator | gpt-6.3-astra / medium | gpt-6.3-astra / medium | gpt-6.3-astra / medium | gpt-6.3-astra / medium | `thread:delegated-task:command%3Amcp%3Af1e4a2aa-8347-44fc-a2bc-394880004de2%3Adelegate-task%3A7b714196-9144-421b-96de-19204f864084` |

The first coordinator reported low effort after a medium selection. The Astra medium coordinator independently repeated the preflight. Executed effort uses the running agent’s own report where the orchestration service records only model identity.

Opus 5.5 approved the product commit and the screenshots at both resolutions, with no blocking findings. It reported low effort despite a high setting. The follow-up corrects the test description of the six historical provenance checks and the separate Spring pin. It also checks the actual Builder gateway and the distance between final stems. Across all nine layouts the closest field or perimeter Hawthorn was 1.72 m from another stem. In Builder the minimum was 2.22 m.

The bank meshes stay fixed. Hawthorn locations may move by up to 1.6 m on a bank or 3.6 m near a tapered cap to avoid stones. This supersedes the earlier placement rule that kept every tree at its initial position. At close zoom bank shrubs partly obscure the wide crown of gnarled C. The follow-up evidence manifest digest is `3e4f7006727373f75b61a6c64e781fb65c36198037208df834ce60cd8b0e3a1b`.

The Gemini high review stopped at the provider quota before a verdict. The alternate Opus route also exhausted its quota before confirming execution. Neither attempt counts as approval.

The second Opus 5.5 reviewer approved `bdcb14bc4b1910f3ad0240ae05a1eacaeb6fcafb` and reported low effort even with fast mode disabled. The owner explicitly accepted the two Opus approvals and authorised integration as a one-time exception to the high-effort review requirement. This exception applies only to this Spring Hawthorn change.

## Final evidence

The release slice ran on `bdcb14bc4b1910f3ad0240ae05a1eacaeb6fcafb` before the documentation commit. Its output SHA-256 is `5a77b0e40d672c3970fbac0eb34e7c692d36a3d08aa155c9eb023008ddf8a687`. The external release manifest records that commit, the test blob, both slice logs and the additional clearance probe and output. Its SHA-256 is `3ee97fa05a193c76d775ec8ecf6ac60eb0a26982f63a3f8e759376afb1de653d`.

The committed stone test checks trunk faces reaching below 1.8 m. A separate full-height check covered 6,467,960 trunk triangles and 6,546,160 crown triangles across all nine layouts on flat and sloped samples. It applied the bank bend corrections, rejected disjoint bounding boxes and checked the remaining triangle pairs against the stone faces. No intersection was found, even treating the transparent regions of the leaf cards as solid.
