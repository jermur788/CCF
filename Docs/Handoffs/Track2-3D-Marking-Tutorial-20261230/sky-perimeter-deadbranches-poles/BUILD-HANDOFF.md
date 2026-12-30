# Walk visual pass · build handoff

The local feature starts at `55af23256dc3c427fbae4a848ac5aa3df5abfe7c` and the Linux player uses `50b107a055ac720d0595c9617dc5ad53654f85b4`. Its identity file and both final test records name that code revision. The baseline player uses `2dccd831f189b91ae10d8bb89aa5b7f0699801e7`. The diff from that build to the base consists of the previous handoff alone. No publication or integration by this builder.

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

The surround uses three staggered rows of existing far meshes from SitkaEdge, SitkaOpen and SitkaInterior with shorter trees mixed into the near row. It follows the pasture and leaves the gate approach clear. A strict majority of living stems in the loaded walk snapshot, including the buffer, triggers it. In large heterogeneous woods that local sample may differ from the whole wood. Scenery contains mesh components only, shares instanced materials and casts no shadows. No entries are added to the aim dictionary, Stand Map, tablet, canopy, ring or light data.

The young Sitka tint is shared by the pole and sapling prefabs, including saplings used as ground cover. A name and GUID search found those two prefab references, the material itself and the existing paint clearance lookup. No protected reference stand or separate portrait material references it. The shared species shader, oak, beech, Scots pine, birch and alder materials are unchanged.

## Verification

Unity 6000.6.0f1 on Linux and Vulkan with the previous qualification profile. The three compiler response files returned 0 errors, 272 warnings and an identical normalized warning list to the prior code. No new warnings in the edited scripts. On the built commit, EditMode `^Rack.*Tests\.` passed 1,060/1,060 and PlayMode `^Rack(Walk|Branches)PlayTests\.` passed 8/8. See `logs/built-edit.xml`, `logs/built-play.xml` and their commit records. The test runner used `CCF_SITKA_SURVEY` pointing to the scratch `forms.json`, with ID, form and hash inputs from the previous audit. Without that optional file the fit test covers the fixed model cases alone.

Before the final shader correction, one suite was interrupted and excluded. An initial run with fresh preferences passed 1,057/1,060. The three known failures were ANewCropTreeReplacesThePreviousComparison, ClearingTheNewCropTreeGoesBackAndMarkingItAgainReturns and ItsRanksMayArriveLate, which assume automatic competitor display off. The prior qualification used private Editor profile's PlayerPrefs setting `CCF.RackWalk.AutoCompetitors=0`. That profile passed before and after the Vulkan projection correction. Neither those tests nor the product default changed. The built commit has not been tested with fresh PlayerPrefs.

The new checks ran against the original implementation first. All eight selected cases failed in `logs/red.xml`, including the fitted start survey, four bare stem cases, the sky range, missing surround and untinted foliage. Changes to existing coverage follow.

- RackDeadBranchesTests moves the two expected-bare pole and coarse cases to positive presence and clearance checks, adds both forks and retains sapling and broadleaf exclusions. Shared geometry is checked per span band. The Sitka material check expects the filtered shader and tube data, and pine still uses the original material. Fit checks now reject bare or buried limbs, measure start heights and allow low foliage to overlap the upper deadwood on coarse, legacy Wolf and pole forms only.
- RackDaylightTests checks cloud bounds and keeps the pre-existing camera antialiasing mode through enable and disable. The existing sky and floor restoration assertions remain.
- RackStandTests checks living majority, bounds, no colliders, no shadow casting, no tree components and unchanged playable stem count.

The build script reported a whole-pack checksum difference with all required art inputs matching, as on base. Its Linux layout and privacy checks passed with the existing upstream binary exceptions. The player in `build/CCF-Linux-x64/CCF.x86_64` is a local playtest export.

## Matched live measurements

The evidence root is `~/ccf-scratch/sky-perimeter-deadbranches-poles-20261230/`. All window captures use Vulkan and normal mouse and keyboard input. The private server used disposable copies and random loopback ports above 50000 and below 61000. Native screenshots, including the actual reticle and any prompts, are in `proof/raw/`. Only the comparison layout, text labels, native crops and the scaled reference are added to the sheets. No gameplay, camera or lighting overrides. The Stand Map and walk share the same engine snapshots.

| Sample | 720p base | 720p built | 1080p base | 1080p built |
|---|---:|---:|---:|---:|
| Opening median ms | 77.03 | 79.92 | 105.92 | 109.17 |
| Looking up median ms | 73.47 | 75.19 | 111.05 | 112.24 |
| Sky mean / P95 / P99 | 201.18 / 215 / 218 | 152.33 / 158 / 160 | 201.49 / 215 / 218 | 152.39 / 158 / 160 |
| Sky at or above 245 | 0% | 0% | 0% | 0% |
| Crown mean | 26.88 | 26.47 | 26.77 | 26.30 |
| Bright floor | 104.49 | 103.96 | 104.32 | 103.81 |
| Shaded floor | 32.50 | 32.41 | 32.35 | 32.28 |
| Bright / shaded | 3.215 | 3.207 | 3.225 | 3.216 |

Seven-second holds after settling, in the uncut stand at (10, 20). Opening yaw 45.67°, looking down 9.08°. Upward view yaw −0.05°, looking up 58°. The four paired medians use 55–88 logged frames per sample. Worst increase 3.8%. These short samples do not establish frame pacing during a long session or on other hardware. The floor measurements and their ratios changed by less than 0.6%.

Screen luma uses Rec. 709 coefficients on 8-bit RGB. In the upward frame use the box from (200, 0) to (1120, 285) at 720p and scale by 1.5 for 1080p. Values at least 140 identify sky, green-dominant values below 115 sample crowns. These are colour masks, not object IDs. The bright appearance on base came from the contrast with dark crowns, with no numerical clipping in this sample. Floor boxes on the matched east and down views are (525, 361)–(565, 373) and (838, 260)–(914, 328). They sample the rack beside (18.75, 21.25) and the shade near (11.25, 21.25), with reported light 0.446 and 0.002. See `stats.py`, `fixed.py` and the floor-samples sheets.

| Median lit needle HSV in degrees and percent | 720p base | 720p built | 1080p base | 1080p built |
|---|---:|---:|---:|---:|
| Pole 71 | 128 / 26 / 33 | 95 / 36 / 24 | 128 / 26 / 33 | 95 / 36 / 24 |
| Adjacent mature | 83 / 34 / 27 | 83 / 35 / 26 | 84 / 33 / 26 | 83 / 35 / 26 |
| Pole 102 | 135 / 27 / 34 | 98 / 33 / 25 | 134 / 26 / 34 | 98 / 33 / 25 |
| Coarse 75 | 98 / 36 / 25 | 98 / 37 / 25 | 98 / 38 / 25 | 98 / 38 / 25 |

For the two rows of sheet 04, `needles.py` uses identical coordinates in both builds, selecting green pixels from the baseline with green 60–154, at least seven above both red and blue, and excluding bright sky in the second image. These samples include effects of fog and occlusion. Pole 71 had reached 70° and 19% value in a first calibration export. The final tint brings it back between mature and coarse hue. The second and rear rows of the surround were also broadened by 16% after inspecting that export. The superseded player was removed and all reported final gates and live results use the replacement.

## Enclosure and play checks

In the uncut stand, the fraction of screen pixels with luma ≥132 across rows 122–269 at 720p fell from 20.07% to 5.42% in the opening view, 57.79% to 8.02% looking west and 34.37% to 7.08% looking south. At 1080p the corresponding figures were 19.97% to 5.58%, 57.58% to 8.41% and 34.14% to 7.26%. This measures the combined sky and surround effect. The threshold is below the measured sky samples on both builds. It is not a geometric measure of canopy cover.

The base and new snapshots in each comparison have equal tree and regeneration records. For the close views the private server accepted pending fell proposals and applied a heavy thinning, leaving 24 survivors in the main capture. This opens a view of individual stems without moving the trees or bypassing the walk camera. In the uncut stand, Habitat Tree on ordinary 74 and coarse 75 was applied and cleared in turn. Both states for both trees were independently read back from the server. The paint, reticle and prompts remained readable, and the tablet opened to its Stand Map. These live mark and tablet checks ran at 720p.

Oak and beech were checked at both sizes in the mixed 40 × 40 m, two-rack wood with 30% oak and 30% beech, seed 20261. Scots pine and the wet valley birch and alder preset were checked at 720p. The original species colours remain recognizable. Distant haze and sky change across woods, so the resulting scenes are not pixel-identical.

I checked the middle facing all four compass points, then walked to approximately 3 m from each boundary and looked out. The new canopy breaks up the continuous bright strip at eye level. Some sky is visible through tree shapes, particularly after thinning and along the open rack. I saw no massed flat wall, floating limbs, prominent repeated pattern, intersections with the rack, conspicuous edge halos or obstruction of the mark in the sampled views. The natural variation is limited by the three reused source meshes.

The fork close-up uses the second half of Rack 1, facing tree 83 from (10, 25.5). The additional close-ups of 126 and coarse 122 use the previous photo setup with 17 survivors, where 122 retains its Wolf form. Its uncut bark exit was 2.4840 m. A different thinning can change which visual form the engine supplies. All 246 IDs, positions, heights, diameters and supplied Sitka forms in the survey matched the uncut live snapshot. Lower wood is harder to distinguish behind coarse green limbs, so the bark measurements also matter on this form.

## Motion and capture accuracy

The twigs sequence follows the right-hand limbs on 124 from 39.96° to 45.72° above level. The capture waits for each new camera position before sending the next four-pixel mouse input. The first 720p base trial was discarded for duplicate poses and repeated using the stem's motion to recognise a new frame. Each retained sequence has 13 consecutive distinct views, 0.48° apart, with stationary refreshes between steps. The time between views varies with frame rate and capture overhead. They are not video at a fixed frame rate. A separate wider pan through the uncut stand is labelled pan.

For the comparison, track rays from the screen box (670, 185)–(781, 303) at 720p, scaled to 1080p, through the 75° vertical field of view. Bilinearly sample screen luma at each step. The root mean square change fell from 5.896 to 3.643 at 720p and 6.046 to 3.765 at 1080p. Absolute jumps greater than 25 fell from 1.276% to 0.521% and 1.399% to 0.553% respectively. A blank sky patch had zero such jumps. This measures the combined effect of new geometry, filtering and softer sky. The old thin lines visibly broke into dots, while the new ends taper and fade. Very fine tips can still disappear against the sky. I saw no trailing image or smearing across the reticle.

All 32 retained walks exited normally and returned the server to the previous state. No Player.log exceptions in the 15 base or 17 new runs. There are 211 verified native PNGs. The opening, floor, sky, pole and fork pairs have identical logged poses. Walking to the close-ups introduces at most 6.1 mm of positional difference and one 0.12° mouse step of yaw on sheet 01, with equal pitch. The separate lower-stems sheet has up to 7.2 mm of drift. The additional mid-stand and high-light walking samples in the extras differ by 11.1 cm. Those are excluded from the floor measurements. See `logs/positions.txt` for pairwise deltas. There was no image registration or retouching.

The player package was verified against its build identity. After capture, home had 18.48 GB free. All private Unity, player, server, display and associated session helpers were closed. Temporary copies of the Unity licence were removed. The saved private PlayerPrefs remain for reproducing the profile.

## Proof index and recheck

Each of the following names has a 720p and 1080p version in `proof/`. Read the left side as the baseline and the right side as the built code. View at native size for the finest twigs.

- `01-dead-branches-lower-r1-124-126-and-coarse-before-vs-after-{720p,1080p}.png` includes the approved first workshop render. The separate lower-stems sheets show the wider context.
- `02-sky-contrast-and-twigs-before-vs-after-{720p,1080p}.png` includes a native crop on tree 124.
- `03-perimeter-enclosure-before-vs-after-{720p,1080p}.png` shows the opening, west and south views before thinning.
- `04-young-sitka-poles-colour-before-vs-after-{720p,1080p}.png` shows 71 and 102 in two groups.

`proof/poses.json` indexes native captures by file with position in metres, yaw, pitch (negative up), build and image hash. `proof/extra/` contains the pans, floor samples, thinning, other woods, edges, marks and tablet. The server snapshots and logs are under `play/runs/`. Each pair uses the same stand setup. The temporary server does not write to the user's save.

1. For a test repeat, use the same warm project on the built code, provision the scratch Unity licence again in `config/unity3d/Unity/licenses` and keep the PlayerPrefs setting above. From the scratch root run `bash verify repeat` with a fresh label. The script runs the two filters with the survey and restores the Editor's incidental change to OakBarkMossy.mat. Start clean and run only one Unity job at a time.
2. With the verified export in place, run `bash w.sh repeat-opening 1280x720 "$(cat normal)"` from the scratch root. Repeat at 1920x1080 with a fresh name. The walk should show trees beyond the hedge, soft cloud and distinct bright and shaded ground. For the heavily thinned view use `PHOTO=1 KEEP=keep.json bash w.sh repeat-thin 1280x720 "$(cat close)"`. Expect thin limbs on 124 and 126, muted green on 71 and a dense backdrop through the gaps. For the mark sequence run `bash w.sh repeat-marks 1280x720 marktwo`. Expect both marks to appear and clear, the map to open and the server to return from the walk.
3. To audit the retained data without launching anything, run `python3 compare.py`, `python3 stats.py before after`, `python3 fixed.py`, `python3 needles.py`, `python3 track.py`, `python3 flicker.py before after` and `python3 checkruns.py` from the evidence root. Use fixed.py for the matched floor samples. The other floor reading in stats.py is from a walking sequence.

No live pruning operation, long play session, different graphics backend or protected reference stand was exercised. Pruning and clearance rely on the automated geometry and renderer tests. Other woods and lighting conditions beyond the views listed here remain unassessed. The evidence and player are local. Independent visual review, publication and integration are outside this handoff.
