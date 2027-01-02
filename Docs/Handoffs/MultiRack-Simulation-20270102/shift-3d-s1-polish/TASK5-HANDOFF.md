# Task 5 — Matched winter beech and sessile oak

Local branch `feat/unity-3d-matched-beech-oak-saplings-20270102` from `57528d80d41741da843158db8e60269e29532cc3`.
Art `69e111e3c`, code `0e90b7f6d108056e44952538d3c4126aa89c5989`. No push or merge.
All player-facing strings are unchanged. No engine, save, scene, package, server or natural regeneration changes.

## Stock and display choices

- Original CCF assets from pack `7213a9f4f`. No standalone public licence. No photos, boards or source files imported.
- Unity imported two FBXs and six 1024² textures, about 9.65 MiB total on disk. All eight SHA-256 values match the export list.
- Each species shares one opaque URP held-tool material with sRGB base, tangent normal and linear UnityMask. Smoothness comes from alpha.
- Beech stands 536.9 mm above the collar, oak 496.8 mm. Stems have 3,906 and 4,494 triangles, roots 3,888 and 3,366.
- Eight full stems per front pouch, 67,200 triangles in the two bundles. Hand adds 7,794 or 7,860 including roots. No stock LOD.
- The old rig drew 15,466 bundle triangles plus 1,298 or 1,494 in hand. Its three leafy renderers stay disabled.
- The grip finishes 141 mm above the target. The renderer seats the collar 16 mm into the litter, with extra depth if needed on a living plant's slope.
- Roots show only during handling. The blue preview uses the same stem, with transparent ink. Planned stems retain the ring through cover.
- Inside an active shelter, restrict horizontal spread to a 50 mm radius. The supplied leafless models remain dormant in a leafy woodland.
- The 0.6 m engine planting height displays at pack size. Interpolate to actual height by 0.9 m, then use the existing young form.
- Below 0.6 m, browsing scales stock down proportionally with the existing minimum engine display input of 0.4 m. These are display choices.

## Checks

- Evidence root S is `~/ccf-scratch/shift-3d-polish-20270102`. Raw captures, measurements and logs are in S/work5 and S/logs.
- Both species failed the shared-stock test on the old rig (no stock mesh under Whip). Unity confirmed the FBX dimensions and triangle counts.
- An early test compile left an orphan lock. A one-use harness copy verified the exact stale file and no holder, then Unity cleaned it. All final gates used the original harness.
- First player `1d76f8c11` left pouches and grip empty. The rig now takes its world pose before URP collects mesh renderers, with a pre-render position test.
- In `2e9ec658e`, bag fabric drew over stems because the rig compresses depth. Shared stock now sorts with the rig. The planted renderer selects world depth only. The root pass clips at the same soil plane as the blade.
- Final Unity 6000.6.0f1 gates in S/logs/t5depthfinal*. Compile 0 errors, 272 normalized warnings identical to base. Affected EditMode 500/500, full PlayMode 30/30, full EditMode 1,314/1,314.
- S/build/CCF-S1-20270102-L05-0e90b7f-Linux-x64 passed with 187 files, +7.17 MiB vs L04. Both builds had 209 warnings. External art pack whole checksum differs, required files match.
- EditMode checked both species on a slope, the full, short and lift contact positions, eye clearance and shelter spread. No slope-specific live stand or exhaustive animation collision study.
- Timed the actual idle kit in Rack 1 from (14.447, 13.280), looking down 85°, same private display and frame logging. Excluded eight settling and four trailing frames.
- L04 → L05 mean frame ms on UHD 630, 720p 162.71 → 160.02, 1080p 189.64 → 186.52. 95th percentiles 170.18 → 168.39 and 197.11 → 194.06. Short runs, still slow. No measured regression or inferred speedup.
- Timing logs are S/work5/{old-720,before-1080,live-720,live-1080}-bag/Player.log. Earlier shallow angles and intermediate builds excluded.
- Reproduce at the Year 8 checkpoint. Pin (18.75,21.25), walk in, equip P, use the wheel to switch species and click either side. Use T for the pair behind them. Return to the Stand Map, Approve and Execute, walk again, then Advance Year once and three more times.
- Both draft and fresh living tubes stayed upright. At both sizes the unsheltered Year 9 heights were 0.635 and 0.883 m, shown as 0.579 and 0.877. Both still have winter buds. At Year 12 they were 1.370 and 1.209 m with green crowns. A spruce partly obscures oak on the right.
- Both sizes used real inputs. In shade, U removed oak and right-click lifted beech. Each left an empty planting list. For bright light, a disposable Stand Map run felled 25 eligible stems and advanced one year. Both plants were accepted at light 1.0.
- At each size, all five plants in the growth run and all three in the closer comparison run returned after Execute with exact positions, species, 0.6 m engine heights and matching shelter flags. No remaining orders or visible twigs through tubes.
- All 29 Player.log files including earlier trials reached shutdown with zero exceptions. The 720p Year 12 player exited 0 with one Mono abort_threads diagnostic after CodeReloadManager destruction.

## Player review

- S/task5/screenshots.txt lists 72 PNGs. Start with `{720p,1080p}-{beech,oak}-00-side-by-side.png`. Crops use 1.18× pouch, 1× hand and 3× ground. The green-plant and green-executed originals show the same pair on moss near (13.75,21.25).
- Species frames 01–08 cover pouch, preview, hand, plan, executed, close, shade and bright. Also see before, map, sheltered, lift and year-08 through year-12 frames.
- In all four comparisons each species reads as the same plant across uses. Beech has finer spreading twigs and pointed buds. Oak has upright shoots with blunt clusters. I saw no orange bush or summer foliage on fresh stock.
- From standing height, silhouette is clearer than bud detail. Litter and bracken can hide a stem, especially at 720p. The compass can cross tips in motion and the right sleeve overlaps oak buds looking down. Owner visual acceptance remains open.

Executed-By: codex/gpt-6.3-astra/high
