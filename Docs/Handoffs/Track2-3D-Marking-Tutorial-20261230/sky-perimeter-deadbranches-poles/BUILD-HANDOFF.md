# Walk visual pass · build handoff

The local feature starts at `55af23256dc3c427fbae4a848ac5aa3df5abfe7c`. The repaired Linux player uses `3d7074e60ac351faa3b6f3da79cce665a3cf5c71`. Its identity file and both final test records name that code revision. The base player uses `2dccd831f189b91ae10d8bb89aa5b7f0699801e7`. The diff from that build to the base consists of the previous handoff alone. The first export used `50b107a055ac720d0595c9617dc5ad53654f85b4`, followed by the handoff `9fb179fa71763d7597683e0610c1d78571869010`. The branch remains local and awaits independent re-review.

## Branches

Sitka collars start just above the paint allowance. The generator spreads whorls within quarter-metre bands, leaving a larger first gap and keeping the lowest tips flatter. Width stays in metres after prefab fitting. The 2.30 m clearance still applies to every vertex. The short ForkedB uses the last part of the butt. On Forked stems where the butt ends below paint, the first free leader carries a short ring. Coarse and pole foliage already extends into the mark zone, so those limbs can be inside the green crown. These are display choices. Growth, selection, the supplied form and pruning records are unchanged.

The survey follows each fitted centreline to its first crossing of the actual bark triangles. Each row describes the lowest such exit on each unpruned tree, above its ground pivot. The private server supplied 246 trees. The four groups without branches on base have no numerical baseline.

| Group | Trees | Base mean m | New minimum m | New mean m | New median m | New maximum m |
|---|---:|---:|---:|---:|---:|---:|
| Ordinary | 219 | 3.8694 | 2.4274 | 2.4808 | 2.4815 | 2.5329 |
| CoarseWolf | 8 | — | 2.4341 | 2.4699 | 2.4790 | 2.4925 |
| Forked | 3 | — | 2.3978 | 2.4024 | 2.3997 | 2.4098 |
| ForkedB | 3 | — | 2.3952 | 2.3979 | 2.3979 | 2.4006 |
| YoungSitkaPole | 13 | — | 2.4288 | 2.4695 | 2.4759 | 2.5012 |
| All | 246 | — | 2.3952 | 2.4779 | 2.4802 | 2.5329 |

No misses. Rack 1 trees 124 and 126 start at 2.4612 and 2.4465 m in the uncut stand. Trees 75 and 83 start at 2.4341 and 2.3952 m. Ordinary stems carry 2.29 limbs below 3.5 m on base and 4.59 now. Including 24 additional model fits, 6,254 limbs measured 5.313–18.902 mm at the centre ring and 5.061–18.033 mm at bark. All entered bark, emerged and cleared paint. The pine fingerprint remains 474142498. The survey is limited to the tested sizes.

## Walk rendering

The cloud shader compresses panorama luminance to a 0.235–0.405 range before tint and exposure. Haze colour follows the horizon. Exposure, ambient light, fog density, sun, floor bindings and project settings are unchanged. Only the walk's generated Sitka deadwood uses a separate colour pass. Its projected tube width sets coverage for thin edges. Whole limbs share a pruning height in both the colour and existing shadow passes. There is no temporal history or camera filter. The pass uses a bark texture and diffuse vertex lighting without the opaque material's per-pixel normal map. Transparent wood is depth-tested against opaque objects but does not write depth, so overlapping fine tips can blend.

The surround uses three staggered rows of existing far meshes from SitkaEdge, SitkaOpen and SitkaInterior with shorter trees mixed into the near row. It follows the pasture and leaves the gate approach clear. A strict majority of living stems in the loaded walk snapshot, including the buffer, triggers it. In large heterogeneous woods that local sample may differ from the whole wood. The scenery root owns the two materials. Its children have only transforms, mesh filters and renderers. They neither cast nor receive shadows. No entries are added to the aim dictionary, Stand Map, tablet, canopy, ring or light data.

The young Sitka tint is shared by the pole and sapling prefabs, including saplings used as ground cover. A name and GUID search found those two prefab references, the material itself and the existing paint clearance lookup. No protected reference stand or separate portrait material references it. The shared species shader, oak, beech, Scots pine, birch and alder materials are unchanged.

## Verification

Unity 6000.6.0f1 on Linux and Vulkan with the previous qualification profile. The three compiler response files returned 0 errors, 272 warnings and an identical normalized warning list to the prior code. No new warnings in the edited scripts. On the built commit, EditMode `^Rack.*Tests\.` passed 1,060/1,060 and PlayMode `^Rack(Walk|Branches)PlayTests\.` passed 8/8. See `logs/built-edit.xml`, `logs/built-play.xml` and their commit records. The test runner used `CCF_SITKA_SURVEY` pointing to the scratch `forms.json`, with ID, form and hash inputs from the previous audit. Without that optional file the fit test covers the fixed model cases alone.

During the original implementation, one suite was interrupted and excluded. An initial run with fresh preferences passed 1,057/1,060. The three known failures were ANewCropTreeReplacesThePreviousComparison, ClearingTheNewCropTreeGoesBackAndMarkingItAgainReturns and ItsRanksMayArriveLate, which assume automatic competitor display off. The prior qualification used the private Editor profile with PlayerPrefs setting `CCF.RackWalk.AutoCompetitors=0`. That profile passed before and after the Vulkan projection correction and on the repaired export. Neither those tests nor the product default changed. The built commit has not been tested with fresh PlayerPrefs.

The new checks ran against the original implementation first. All eight selected cases failed in `logs/red.xml`, including the fitted start survey, four bare stem cases, the sky range, missing surround and untinted foliage. Changes to existing coverage follow.

- RackDeadBranchesTests moves the two expected-bare pole and coarse cases to positive presence and clearance checks, adds both forks and retains sapling and broadleaf exclusions. Shared geometry is checked per span band. The Sitka material check expects the filtered shader and tube data, and pine still uses the original material. Fit checks now reject bare or buried limbs, measure start heights and allow low foliage to overlap the upper deadwood on coarse, legacy Wolf and pole forms only.
- RackDaylightTests checks cloud bounds and keeps the pre-existing camera antialiasing mode through enable and disable. The existing sky and floor restoration assertions remain.
- RackStandTests checks living majority, bounds, no colliders, no shadow casting, no tree components and unchanged playable stem count. The repair extends the same test to check for two shared instanced materials, retained cutouts, one shader pass, no shader errors, the queue after opaque depth, and no received shadows.

The build script reported a whole-pack checksum difference with all required art inputs matching, as on base. Its Linux layout and privacy checks passed with the existing upstream binary exceptions. The player in `build/CCF-Linux-x64/CCF.x86_64` is a local playtest export. The package manifest SHA-256 is `8648fab0ee235b075a16a97fe67dcc3197e50ab82a8eb999016ef3f93152ca98`.

## Repair 1 · cost after thinning

**The first version missed the 10% limit.** The previous 3.8% figure covered just two uncut views. It was incorrect to present that as the worst case. The independent review found 11–30% extra frame time in six views after thinning and up to 44% in earlier close-up logs. The original sheets are retained under `proof-round0/`.

I repeated the review route from (10, 20) at 720p on the original players, using the reviewer's `r.sh`, `keep.json` and `perf.py`, then walked to approximately 3 m from each boundary. With 24 survivors, the six increases were 10.9%, 12.2%, 12.7%, 20.2%, 25.4% and 26.4% in opening, north, east, south, west and west-up order. The four edges took 20.98 → 27.67, 21.12 → 27.77, 19.57 → 25.89 and 20.85 → 26.81 ms respectively in north, east, south and west order. The extra cost was large even where nearly all the playable trees were behind the player.

### What cost the time

The uncommitted diagnostic player switched one feature at a time in the same live walk. The table gives medians in ms for 3-second holds, west at 20° up and the north bank at 18° up. The full setup was measured at the start and end. “Old” means the base sky or base twig material was restored in isolation, leaving the other changes on. Diagnostic runs are separate from the release comparison.

| Configuration | West 720p | Bank 720p | West 1080p | Bank 1080p |
|---|---:|---:|---:|---:|
| Original full setup | 29.36 | 24.50 | 53.15 | 51.19 |
| Surround hidden | 22.74 | 17.77 | 40.58 | 37.63 |
| Old sky and haze only | 29.43 | 24.47 | 53.33 | 51.54 |
| Old twig material only | 29.34 | 24.40 | 53.10 | 51.18 |
| One pass, triangles collapsed before rasterization | 23.11 | 18.04 | 40.91 | 37.89 |
| One pass, solid vertex colours | 23.66 | 18.59 | 42.09 | 39.26 |
| One pass, textured cutout, all rows | 23.74 | 18.72 | 42.19 | 39.63 |
| One pass, textured cutout, nearest row only | 23.09 | 18.00 | 41.14 | 38.00 |
| Original full setup again | 29.35 | 24.41 | 53.15 | 51.17 |

In the thinned stand, 214 trees used 428 renderers, 642 material slots and 628,392 vertices before culling and instancing. Slots are not a count of GPU draw calls. Keeping submissions and collapsing the triangles in the simple pass added 0.26–0.37 ms above hiding all trees. Rasterizing solid geometry added a further 0.55–1.38 ms. Keeping texture sampling and leaf cutouts added another 0.08–0.37 ms over solid. The solid case also changes occlusion, so those differences are estimates. The large saving came from replacing the normal-mapped depth and lit passes with one pass on the same overlapping geometry, saving 5.6–11.6 ms. This timing experiment cannot separate the cost of the depth pass from lighting or count fragments directly. Neither sky nor twig material explained the regression. See `logs/isolated.txt` and `python3 times.py repro`.

The repair keeps the same meshes, texture cutouts, per-tree variation, placement, gate clearance and three rows. The new perimeter-only shader lights vertices, samples one texture and writes depth immediately after the opaque scene, before the thin branches and overlays. Distant trees no longer receive shadows or contribute to the opaque depth-normal prepass. Two shared instanced materials are released with their scenery root. The nearest-row-only option saved a further 0.65–1.64 ms and would have lost coverage from the two rear rows. There is no change to the HUD, playable tree shading, sky, twigs, pole tint or engine in this repair.

## Final player timing

All figures below use the original base player and the new final export on Intel UHD Graphics 630, Vulkan. Each state and resolution ran base, new, base, new with identical tree and regeneration records. Each cell uses the median of the two per-run frame-time medians. A positive delta means slower. Timing holds use four seconds for the main views and three seconds for supplementary close views, excluding six initial frames and the last frame. These are short fixed-view samples on this host. They do not measure worst-frame pacing.

Opening, cardinal directions, WestUp and Sky are at (10, 20). WestUp looks up 20° and Sky looks north 58° up. EdgeN, EdgeE, EdgeS and EdgeW face outwards approximately 3 m inside the bank. NorthBank is much closer, at (10.02, 39.62), looking 18° up. The other thinned rows correspond to the close-up walk, including both elevations on 124 and 126.

MidN, MidE, MidS and MidW face the four compass points from the middle near (19.8, 20). Three additional thinned views come from the already logged still sections of each close-up route. BankUp is the reviewer's most expensive case, looking 36° up and north at the hedge before turning towards 124. BankTurn is the intermediate turn to 65° east of north at that elevation. NWCorner faces west near (0.475, 39.64) at 18° up. These samples use the same six-frame start and one-frame end trim. BankTurn has the shortest intervals (9–24 frames after trimming), so take it as a supplementary check. Re-extracting BankUp from the earlier close-up logs gave 14.93 → 21.10 ms at 720p and 29.54 → 42.60 ms at 1080p.

The run scripts and measurements are in the scratch root. `python3 times.py` reads `play/runs/{b,a}-{open,thin}{1,2}-{size}/` (b is base, a is the new build). It reads the held samples from timing.jsonl and the three extra sections from Player.log via bank.py. The per-view JSON summaries in logs include both individual pairs, position and angle differences. To repeat an individual route from the scratch root use `PHOTO=1 KEEP=keep.json bash r.sh a rerunthin1 1280x720 course:thin` or `bash r.sh b rerunopen1 1920x1080 course:open` with fresh run names. Use both players and sizes for a repeat comparison.

All 86 comparisons were within the 10% limit. The largest increases were 5.10% and 3.61% in the uncut stand and 6.80% and 6.49% after thinning at 720p and 1080p respectively. Neither individual pair exceeded 10% in any view. The largest single-pair increase was 7.19%, at BankUp in the second 720p pair after thinning. Initial camera positions matched. Navigation using normal controls introduced up to 0.318 m of displacement on the approaches to the edges or middle, at most 0.12° in yaw, and no pitch difference. The north bank looking up 36° matched to within a millimetre. Deltas are computed before rounding.

### Uncut

| View | 720p base | New | Δ ms | Δ % | 1080p base | New | Δ ms | Δ % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Opening | 76.65 | 78.11 | +1.46 | +1.9% | 107.64 | 108.33 | +0.70 | +0.6% |
| North | 67.83 | 69.19 | +1.37 | +2.0% | 97.75 | 97.80 | +0.06 | +0.1% |
| East | 79.35 | 81.01 | +1.65 | +2.1% | 112.74 | 113.59 | +0.85 | +0.8% |
| South | 61.06 | 62.28 | +1.22 | +2.0% | 90.53 | 91.36 | +0.83 | +0.9% |
| West | 46.46 | 47.54 | +1.08 | +2.3% | 71.37 | 71.81 | +0.44 | +0.6% |
| WestUp | 52.85 | 53.66 | +0.81 | +1.5% | 83.13 | 83.31 | +0.19 | +0.2% |
| Sky | 73.62 | 73.96 | +0.35 | +0.5% | 112.59 | 112.39 | -0.20 | -0.2% |
| EdgeN | 27.42 | 28.55 | +1.13 | +4.1% | 49.03 | 49.61 | +0.58 | +1.2% |
| EdgeE | 22.93 | 23.98 | +1.05 | +4.6% | 42.35 | 43.49 | +1.14 | +2.7% |
| MidN | 71.45 | 72.79 | +1.34 | +1.9% | 104.60 | 104.89 | +0.30 | +0.3% |
| MidE | 72.82 | 73.91 | +1.09 | +1.5% | 108.08 | 108.52 | +0.44 | +0.4% |
| MidS | 67.24 | 68.37 | +1.12 | +1.7% | 102.93 | 103.25 | +0.33 | +0.3% |
| MidW | 71.30 | 72.59 | +1.29 | +1.8% | 105.40 | 105.70 | +0.30 | +0.3% |
| EdgeS | 20.93 | 22.00 | +1.07 | +5.1% | 39.66 | 41.09 | +1.43 | +3.6% |
| EdgeW | 22.86 | 24.01 | +1.15 | +5.0% | 42.83 | 44.06 | +1.23 | +2.9% |

### Thinned to 24 trees

| View | 720p base | New | Δ ms | Δ % | 1080p base | New | Δ ms | Δ % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Opening | 37.44 | 38.46 | +1.02 | +2.7% | 64.11 | 65.38 | +1.27 | +2.0% |
| North | 35.65 | 36.66 | +1.02 | +2.9% | 60.71 | 62.19 | +1.48 | +2.4% |
| East | 34.01 | 35.20 | +1.18 | +3.5% | 58.23 | 59.57 | +1.34 | +2.3% |
| South | 27.11 | 28.15 | +1.04 | +3.8% | 48.75 | 50.23 | +1.48 | +3.0% |
| West | 24.64 | 25.62 | +0.98 | +4.0% | 44.37 | 46.26 | +1.88 | +4.2% |
| WestUp | 22.94 | 23.86 | +0.93 | +4.0% | 40.77 | 42.58 | +1.81 | +4.4% |
| Sky | 23.95 | 24.29 | +0.34 | +1.4% | 42.29 | 42.66 | +0.37 | +0.9% |
| Poles | 27.40 | 28.30 | +0.90 | +3.3% | 47.51 | 49.09 | +1.57 | +3.3% |
| Fork | 32.49 | 33.33 | +0.84 | +2.6% | 56.01 | 57.48 | +1.47 | +2.6% |
| Coarse | 29.61 | 30.62 | +1.01 | +3.4% | 49.64 | 50.87 | +1.23 | +2.5% |
| Pair | 32.87 | 33.83 | +0.96 | +2.9% | 55.16 | 56.30 | +1.14 | +2.1% |
| Twigs | 27.41 | 28.24 | +0.84 | +3.0% | 47.16 | 48.43 | +1.27 | +2.7% |
| 124 | 20.89 | 22.13 | +1.25 | +6.0% | 36.37 | 38.16 | +1.79 | +4.9% |
| 124base | 33.84 | 35.18 | +1.33 | +3.9% | 57.16 | 58.85 | +1.69 | +3.0% |
| NorthBank | 17.85 | 18.87 | +1.02 | +5.7% | 37.74 | 39.79 | +2.05 | +5.4% |
| 126 | 34.95 | 36.31 | +1.36 | +3.9% | 58.01 | 59.93 | +1.92 | +3.3% |
| 126base | 37.75 | 39.08 | +1.33 | +3.5% | 62.85 | 64.75 | +1.90 | +3.0% |
| EdgeN | 20.78 | 21.90 | +1.12 | +5.4% | 39.39 | 41.37 | +1.98 | +5.0% |
| EdgeE | 20.89 | 21.98 | +1.09 | +5.2% | 40.29 | 42.35 | +2.06 | +5.1% |
| MidN | 37.21 | 38.28 | +1.06 | +2.9% | 63.93 | 65.32 | +1.39 | +2.2% |
| MidE | 29.69 | 30.80 | +1.11 | +3.7% | 52.37 | 53.91 | +1.54 | +2.9% |
| MidS | 28.15 | 29.21 | +1.06 | +3.8% | 50.30 | 51.77 | +1.47 | +2.9% |
| MidW | 34.18 | 35.09 | +0.90 | +2.6% | 59.34 | 60.74 | +1.41 | +2.4% |
| EdgeS | 19.29 | 20.28 | +0.99 | +5.1% | 39.27 | 41.30 | +2.03 | +5.2% |
| EdgeW | 20.55 | 21.52 | +0.97 | +4.7% | 40.76 | 42.71 | +1.95 | +4.8% |
| BankUp | 14.73 | 15.73 | +1.00 | +6.8% | 29.42 | 31.33 | +1.91 | +6.5% |
| BankTurn | 20.48 | 21.58 | +1.10 | +5.4% | 37.25 | 39.05 | +1.79 | +4.8% |
| NWCorner | 18.94 | 20.00 | +1.05 | +5.6% | 39.42 | 41.30 | +1.88 | +4.8% |

## Matched live measurements

The evidence root is `~/ccf-scratch/sky-perimeter-deadbranches-poles-20261230/`. All window captures use Vulkan and normal mouse and keyboard input. The private server used disposable copies and random loopback ports above 50000 and below 61000. Native screenshots, including the actual reticle and any prompts, are in `proof/raw/`. Only the comparison layout, text labels, native crops and the scaled reference are added to the sheets. No gameplay, camera or lighting overrides. The Stand Map and walk share the same engine snapshots.

| Sample | 720p base | 720p built | 1080p base | 1080p built |
|---|---:|---:|---:|---:|
| Separate seven-second opening hold, ms | 77.03 | 77.47 | 105.92 | 107.97 |
| Separate seven-second upward hold, ms | 73.47 | 73.42 | 111.05 | 111.79 |
| Sky mean / P95 / P99 | 201.18 / 215 / 218 | 152.33 / 158 / 160 | 201.49 / 215 / 218 | 152.39 / 158 / 160 |
| Sky at or above 245 | 0% | 0% | 0% | 0% |
| Crown mean | 26.88 | 26.46 | 26.77 | 26.29 |
| Bright floor | 104.49 | 104.04 | 104.32 | 103.84 |
| Shaded floor | 32.50 | 32.41 | 32.35 | 32.28 |
| Bright / shaded | 3.215 | 3.210 | 3.225 | 3.217 |

These separate holds come from the normal screenshot runs at (10, 20) in the uncut stand. The opening faces 45.67° with 9.08° downward tilt. The upward view faces −0.05° and looks up 58°. The two holds were repeated while collecting the new proof and are excluded from the alternating-pair results above. Floor samples and their ratios changed by less than 0.5%.

Screen luma uses Rec. 709 coefficients on 8-bit RGB. In the upward frame use the box from (200, 0) to (1120, 285) at 720p and scale by 1.5 for 1080p. Values at least 140 identify sky, green-dominant values below 115 sample crowns. These are colour masks. The bright appearance on base came from the contrast with dark crowns, with no numerical clipping in this sample. Floor boxes on the matched east and down views are (525, 361)–(565, 373) and (838, 260)–(914, 328). They sample the rack beside (18.75, 21.25) and the shade near (11.25, 21.25), with reported light 0.446 and 0.002. See `stats.py`, `fixed.py` and the floor-samples sheets.

| Median lit needle HSV in degrees and percent | 720p base | 720p built | 1080p base | 1080p built |
|---|---:|---:|---:|---:|
| Pole 71 | 128 / 26 / 33 | 94 / 36 / 24 | 128 / 26 / 33 | 95 / 36 / 24 |
| Adjacent mature | 83 / 34 / 27 | 83 / 35 / 26 | 84 / 33 / 26 | 83 / 35 / 26 |
| Pole 102 | 135 / 27 / 34 | 98 / 33 / 25 | 134 / 26 / 34 | 98 / 33 / 25 |
| Coarse 75 | 98 / 36 / 25 | 98 / 37 / 25 | 98 / 38 / 25 | 98 / 38 / 25 |

For the two rows of sheet 04, `needles.py` uses identical coordinates in both builds, selecting green pixels from the baseline with green 60–154, at least seven above both red and blue, and excluding bright sky in the second image. These samples include effects of fog and occlusion. Pole 71 had reached 70° and 19% value in a first calibration export. The final tint brings it back between mature and coarse hue. The second and rear rows of the surround were also broadened by 16% after inspecting that export. The superseded task and diagnostic players have been removed. The base export is untouched. The measurements in this section use the repaired export.

## Enclosure and play checks

In sheet 03 the bright-band fraction is the proportion of pixels with luma ≥132 across rows 122–269 at 720p, scaled by 1.5 at 1080p. The threshold is below the sky samples in both builds. Both sky brightness and foliage affect this measurement.

| View | 720p base | First | Repair | 1080p base | First | Repair |
|---|---:|---:|---:|---:|---:|---:|
| Opening | 20.07% | 5.42% | 5.39% | 19.97% | 5.58% | 5.65% |
| West | 57.79% | 8.02% | 8.19% | 57.58% | 8.41% | 8.59% |
| South | 34.37% | 7.08% | 7.06% | 34.14% | 7.26% | 7.35% |

At the precision shown, the repair stays within 0.18 percentage points of the reviewed images. The separate timing route looks level for the cardinal views. In its thinned opening the fraction fell from 59.99% to 13.17% at 720p and from 59.98% to 13.80% at 1080p. At the four edges after thinning the results ranged from 11.60% to 15.00% and 11.88% to 15.53% respectively. The middle and edge figures for both stands are in `logs/edge-bands.txt`, with unretouched comparisons in `proof/extra/performance-*.png`.

For the first alternating pair, these are percentages of bright pixels from the same band, base → repair. The edge and middle views are level. The opening faces slightly down.

| View | Uncut 720p | Uncut 1080p | Thinned 720p | Thinned 1080p |
|---|---:|---:|---:|---:|
| Opening | 20.06 → 5.39 | 19.97 → 5.65 | 59.99 → 13.17 | 59.98 → 13.80 |
| North | 20.38 → 2.94 | 20.44 → 3.14 | 50.23 → 14.15 | 50.14 → 14.69 |
| East | 1.93 → 0.11 | 1.95 → 0.15 | 62.34 → 38.76 | 62.32 → 39.10 |
| South | 16.55 → 2.59 | 16.56 → 2.76 | 83.95 → 30.82 | 83.85 → 31.45 |
| West | 52.92 → 6.60 | 52.83 → 7.01 | 92.58 → 13.02 | 92.56 → 13.78 |
| MidN | 11.69 → 6.21 | 11.92 → 6.36 | 46.27 → 18.44 | 46.29 → 18.68 |
| MidE | 4.03 → 0.45 | 4.26 → 0.49 | 85.28 → 39.59 | 85.13 → 40.18 |
| MidS | 16.46 → 5.26 | 16.30 → 5.39 | 82.11 → 32.15 | 81.96 → 33.14 |
| MidW | 5.10 → 0.35 | 5.04 → 0.39 | 58.43 → 23.55 | 58.41 → 23.90 |
| EdgeN | 72.67 → 12.69 | 69.79 → 12.64 | 99.05 → 15.00 | 98.98 → 15.53 |
| EdgeE | 86.44 → 12.24 | 86.00 → 12.93 | 95.66 → 13.88 | 95.47 → 14.46 |
| EdgeS | 95.29 → 13.01 | 96.17 → 13.39 | 94.85 → 14.46 | 95.35 → 14.63 |
| EdgeW | 88.01 → 13.02 | 85.96 → 12.38 | 87.38 → 11.60 | 87.26 → 11.88 |

The base and new snapshots in each comparison have equal tree and regeneration records. For the close views the private server accepted pending fell proposals and applied a heavy thinning, leaving 24 survivors in the main capture. This opens a view of individual stems without moving the trees or bypassing the walk camera. In the uncut stand, Habitat Tree on ordinary 74 and coarse 75 was applied and cleared in turn. Both states for both trees were independently read back from the server. The paint, reticle and prompts remained readable, and the tablet opened to its Stand Map. These live mark and tablet checks ran at 720p. On the first attempt the navigation script overshot the approach to 74 and stopped before marking. The player exited cleanly. The repeat used the earlier walk’s recorded waypoints and verified both targets before clicking. See `tmp/mark-navigation/` for the excluded attempt.

Oak and beech were checked at both sizes in the mixed 40 × 40 m, two-rack wood with 30% oak and 30% beech, seed 20261. Scots pine and the wet valley birch and alder preset were checked at 720p. The original species colours remain recognizable. Distant haze and sky change across woods, so the resulting scenes are not pixel-identical.

I checked the middle facing all four compass points, then walked to approximately 3 m from each boundary and looked out. The new canopy breaks up the continuous bright strip at eye level. Some sky is visible through tree shapes, particularly after thinning and along the open rack. I saw no massed flat wall, floating limbs, prominent repeated pattern, intersections with the rack, conspicuous edge halos or obstruction of the mark in the sampled views. The natural variation is limited by the three reused source meshes. Close to the hedge, the low-detail sprays still read as broad clumps.

The fork close-up uses the second half of Rack 1, facing tree 83 from (10, 25.5). The additional close-ups of 126 and coarse 122 use the previous photo setup with 17 survivors, where 122 retains its Wolf form. Its uncut bark exit was 2.4840 m. A different thinning can change which visual form the engine supplies. All 246 IDs, positions, heights, diameters and supplied Sitka forms in the survey matched the uncut live snapshot. Lower wood is harder to distinguish behind coarse green limbs, so the bark measurements also matter on this form.

## Motion and capture accuracy

The twigs sequence follows the right-hand limbs on 124 from 39.96° to 45.72° above level. The capture waits for each new camera position before sending the next four-pixel mouse input. The first 720p base trial was discarded for duplicate poses and repeated using the stem's motion to recognise a new frame. Each retained sequence has 13 consecutive distinct views, 0.48° apart, with stationary refreshes between steps. The time between views varies with frame rate and capture overhead. They are not video at a fixed frame rate. A separate wider pan through the uncut stand is labelled pan.

For the comparison, track rays from the screen box (670, 185)–(781, 303) at 720p, scaled to 1080p, through the 75° vertical field of view. Bilinearly sample screen luma at each step. The root mean square change fell from 5.896 to 3.660 at 720p and 6.046 to 3.766 at 1080p. Absolute jumps greater than 25 fell from 1.276% to 0.523% and 1.399% to 0.553% respectively. A blank sky patch had zero such jumps. This measures the combined effect of new geometry, filtering and softer sky. The old thin lines visibly broke into dots, while the new ends taper and fade. Very fine tips can still disappear against the sky. I saw no trailing image or smearing across the reticle.

All 32 retained proof walks (15 base, 17 repair) and the separate 16 timing walks (8 base, 8 repair) exited normally and returned the server to the previous state with zero Player.log exceptions. The 319 verified native PNGs include 108 additional timing-route captures. All 101 original Before files are byte-identical to their archived versions. All 110 original After views were recaptured on the repaired player. The opening, floor, sky, pole and fork pairs have identical logged poses. Walking to the close-ups introduces at most 5.4 mm of positional difference and one 0.12° mouse step of yaw on sheet 01, with equal pitch. The separate lower-stems sheet has about 1.5 mm of drift at most. The additional mid-stand and high-light walking samples in the extras differ by 12.5 cm. Those are excluded from the floor measurements. See `logs/positions.txt` for pairwise deltas. The unpaired 720p edge views differ from the first export by at most 10.6 cm with matched angles. The unpaired 720p mark and tablet captures differ from the first export by at most 7.3 cm and 0.6° of yaw. There was no image registration or retouching.

All 187 files in the manifest matched their sizes and hashes. The player package was verified against its build identity. After capture, home had 16.93 GB free. All private Unity, player, server, display and associated session helpers were closed. Temporary copies of the Unity licence were removed. The saved private PlayerPrefs remain for reproducing the profile.

## Proof index and recheck

Each of the following names has a 720p and 1080p version in `proof/`. Read the left side as the baseline and the right side as the built code. View at native size for the finest twigs.

- `01-dead-branches-lower-r1-124-126-and-coarse-before-vs-after-{720p,1080p}.png` includes the approved first workshop render. The separate lower-stems sheets show the wider context.
- `02-sky-contrast-and-twigs-before-vs-after-{720p,1080p}.png` includes a native crop on tree 124.
- `03-perimeter-enclosure-before-vs-after-{720p,1080p}.png` shows the opening, west and south views before thinning.
- `04-young-sitka-poles-colour-before-vs-after-{720p,1080p}.png` shows 71 and 102 in two groups.

`proof/poses.json` indexes native captures by file with position in metres, yaw, pitch (negative up), build and image hash. `proof/extra/` contains the pans, floor samples, thinning, other woods, edges, marks and tablet. Files labelled b and a are the base and repaired timing captures respectively. The server snapshots and logs are under `play/runs/`. Each pair uses the same stand setup. The temporary server does not write to the user's save.

1. For a test repeat, use the same warm project on the built code, provision the scratch Unity licence again in `config/unity3d/Unity/licenses` and keep the PlayerPrefs setting above. From the scratch root run `bash verify repeat` with a fresh label. The script runs the two filters with the survey and restores the Editor's incidental change to OakBarkMossy.mat. Start clean and run only one Unity job at a time.
2. With the verified export in place, run `bash w.sh repeat-opening 1280x720 "$(cat normal)"` from the scratch root. Repeat at 1920x1080 with a fresh name. The walk should show trees beyond the hedge, soft cloud and distinct bright and shaded ground. For the heavily thinned view use `PHOTO=1 KEEP=keep.json bash w.sh repeat-thin 1280x720 "$(cat close)"`. Expect thin limbs on 124 and 126, muted green on 71 and a dense backdrop through the gaps. For the mark sequence run `bash w.sh repeat-marks 1280x720 marktwo`. Expect both marks to appear and clear, the map to open and the server to return from the walk.
3. To audit the retained data without launching anything, run `python3 compare.py`, `python3 stats.py before after`, `python3 fixed.py`, `python3 needles.py`, `python3 track.py`, `python3 flicker.py before after`, `python3 checkruns.py`, `python3 bands.py` and `python3 checkperf.py` from the evidence root. Run `python3 audit-repair.py` to check package contents, archive hashes and unpaired poses. Use fixed.py for the matched floor samples. The other floor reading in stats.py is from a walking sequence.

No live pruning operation, long play session, different graphics backend, hilly stand or protected reference stand was exercised in this repair. Pruning and clearance rely on the automated geometry and renderer tests on the new commit. The independent reviewer tested live pruning on the previous build. Other woods and lighting conditions beyond the views listed here remain unassessed. The evidence and player are local. Independent re-review, publication and integration are outside this handoff.
