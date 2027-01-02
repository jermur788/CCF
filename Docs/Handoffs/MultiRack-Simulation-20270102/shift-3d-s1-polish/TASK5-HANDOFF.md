# Task 5 — Matched winter beech and sessile oak

Branch `feat/unity-3d-matched-beech-oak-saplings-20270102` from `57528d80d`. Local commits only, pending review and integration.
Pack `7213a9f4f`, art `69e111e3c`, initial code `0e90b7f6d`, repair from `52fd4c107` through `3e3a2ebce0ce35f3c6d2fa45d2668341683516ad`.
The only player-facing string change is `v0.9` → `v0.1.5`, matching the Stand Map. No engine, save, scene, package, server or natural regeneration changes.

## Stock and display

- Original CCF assets. No standalone public licence. Two FBXs and six 1024² textures, 9.65 MiB. All eight match the export hashes.
- One shared opaque held-tool material per species uses the sRGB base, tangent normal and linear UnityMask with smoothness in alpha.
- Above the collar, beech is 536.9 mm and oak 496.8 mm. Stems have 3,906 and 4,494 triangles, roots 3,888 and 3,366.
- Eight full stems per front pouch, 67,200 triangles together. Hand adds 7,794 or 7,860 including roots. No stock LOD. The old leafy renderers stay disabled.
- The grip finishes 141 mm above the target. Seat 16 mm into litter with extra depth if needed on a slope. Clip bare roots at the soil plane during handling.
- Blue preview uses the same stem with transparent ink. Planned stems retain their ring. Active shelters restrict spread to a 50 mm radius.
- The 0.6 m engine planting height displays at pack size. Interpolate to actual height by 0.9 m, then use the existing leafy young form in one step.
- Browsing below 0.6 m scales the model down proportionally to a minimum display input of 0.4 m. Dormant stock in a leafy woodland is deliberate.

## Repair evidence

- S is `~/ccf-scratch/shift-3d-polish-20270102`. Logs in S/logs, raw runs in S/work5 and pictures in S/task5.
- B1. The seated stem's material property block took it out of the SRP Batcher. In matched renders the glossy reflection went black. Disabling batching reproduced the darker colour even in the pouch.
- Albedo, smoothness and diffuse light agreed. The pouch and hand kept the sky reflection appropriate to the pack's smoothness map. The repair keeps that colour by setting the renderer shader user value to 1 only for world depth.
- `RackSpadeTests.SameStockFromBagToHandToDraftToLivingTree` now renders each actual stem at one pose with identical lighting. Both cases failed on the original code (`t5r1redexact`). Diagnostic passes are in `t5r1iso{before,after}`.
- Each row gives mean sRGB in the 900² test for pouch and hand before, plan and living before, then all four after.
- Beech (5,978 pixels) 0.4699/0.3813/0.3095 | 0.4560/0.3625/0.2822 | 0.4699/0.3813/0.3095.
- Oak (5,000 pixels) 0.4028/0.3159/0.2419 | 0.3850/0.2919/0.2074 | 0.4028/0.3159/0.2419.
- Disposable PlayMode probe (`t5r1counts{before,after}`), kit plus eight drafts. Standard/SRP draws 9/21 → 1/29. Total 30 both, SetPass 14 → 8. Kit alone 1/21 both. Placement trial used 9° before final 12° clearance.
- N4. Leaned only the inner oak away from the sleeve. The isolated bud disappeared in both live views at 85° down. Twigs still overlap the sleeve edge. Compare S/work5/r1sleeve{720,1080}.png.
- Unity 6000.6.0f1 gates `t5r1final*` on the repair code. Compile zero errors, 272 normalized warnings identical to base. Affected EditMode 654/654, full EditMode 1,314/1,314 and full PlayMode 30/30. No skips.
- An early temporary probe failed to compile. The one-use recovery harness checked the exact orphan lock and no holder, then Unity cleaned it. No temporary probe remains. Standard harness for all final gates.
- S/build/CCF-S1-20270102-L05-3e3a2eb-Linux-x64 passed with 187 files and 209 build warnings, the same count as before. Required external art files matched despite the existing whole-pack checksum warning.
- Idle kit at (14.447,13.280), 85° down, UHD 630. Excluded eight settling and four trailing frames from S/work5/r1{before,after}-{720,1080}-bag/Player.log.
- Mean ms 720p 161.04 → 159.95, 1080p 185.91 → 185.24. 95th percentiles 163.26 → 161.99 and 188.88 → 187.64. Short samples, still slow. No observed regression.
- Real Stand Map and X11 inputs at 1280×720 and 1920×1080. After Approve and Execute, all three returned at exact planned positions with matching species, 0.6 m engine heights and shelter flags. No remaining orders.
- Six repair runs and two baseline timing runs exited 0 with zero Player.log exceptions. See S/work5/r1{green,after,before}-* and r1metrics.log.

## Player review and limits

- Start with `{720p,1080p}-{beech,oak}-00-side-by-side.png`. Pouch 1.18×, hand 1× and ground 3×. The version is visible in 1080p-opening-v0.1.5.png.
- S/task5/screenshots.txt lists 73 PNGs. Refreshed frames 00–05, green pairs, map steps and the opening. The compass can cross branch tips in the hand.
- From the Year 8 checkpoint, pin (13.75,21.25), walk in, equip P, click either side and switch with the wheel. Return to the Stand Map, Approve and Execute, then walk in again.
- Earlier growth, shelter, shade, bright light, undo and lift captures are from the initial code. Growth run pin (18.75,21.25). Advance one year and then three more.
- At the shaded site both plants still had winter buds after one year (Year 9). At that site Year 12 showed green crowns at 1.370 and 1.209 m. The spruce partly hides oak.
- At the review's brighter site, after just one year beech was already green and leafy at 0.95 m and oak still bare at 0.54 m. Four years on, both were leafy at 2.00 and 1.20 m. No orange bush.
- N1. Held stems follow planting direction. Planned and living stock use yaw zero, so a stem can turn at release.
- N3. Living oak has no ring and is hard to spot on moss at standing height, especially at 720p.
- N5. The held-tool shader has no haze and the stems cast no shadow. The reviewer saw no issue within about 4 m.
- No exhaustive animation or viewing-angle sweep. Earlier slope, growth and shelter evidence was not repeated for this repair. Owner visual acceptance remains open.

Executed-By: codex/gpt-6.3-astra/high
