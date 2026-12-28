# Playtest fixes 4 · implementation handoff

CCF Agent · sole Unity builder · `feat/unity-3d-playtest-fixes4-20261228` · ready for review, pending integration.
Base and context L119 `8c12e3fabf33c19626dde8e0fe405b35780f5e41`. Linux L122 uses `64de14068cd9a57fd9ac82d01634e24a77aff097`. The handoff commit changes documentation only.

## Try it in a rack

1. Spray blue, orange and white. Press Q. Orange outlines show proposed crown footprints on the ground. The preview keeps the bark, crown, roots, paint and shadows in place. It makes no prediction of light or regrowth.
2. Select a tree on the map and set a waypoint. The [gold barrel](barrel.jpg) draws through bark. It tightens near the trunk and softens over the tablet glass. Delete clears a pin. R still offers a deliberately hidden HUD.
3. Press M to expand the explanation. The dark key on a cream keycap stays separate from the gold caption in both states.
4. Switch windows while moving or reading. On return the walk recaptures mouse look. The tablet and a deliberately freed pointer stay clickable.
5. A confirmed Crop Tree spray opens Crop Lens by default. Esc → Settings → Auto-show competitors remembers the choice. Switching it off leaves manual lens control intact.
6. Press F on foot or on the tablet to cycle Crop Lens, Habitat Lens and Off. The active group stays visible in the woodland and on the map.
7. Tab opens Map with a free cursor. Aim within 4 m and press E for [Tree Info](info.jpg) with up to five ranked competitors, icons, distances and DBH. Click Work Plan for the third page. B expands or restores, Esc lowers and V releases the pointer on foot. Only the smaller upright grip remains. Returning players see the new controls once.
8. N or Settings toggles a corner map spanning one or two racks. Both maps use the bundled overhead crowns. The corner map yields to the tablet and comparison cards.
9. Objectives show from the first frame of the guided walk. In Stage 2, mark one or two rivals of a crowded earlier Crop Tree in 3D before returning to the Stand Map. Compare a new Crop Tree’s rivals without marking them.
10. [Stage 3](ground.jpg) asks how light affects young growth. Inspect the brighter ground near a recorded cut and look down to move the marker to a darker comparison, preferring a standing crown away from cuts. Tab relates the ground to the canopy. With no reading, the guide asks for observations.

## Checks and evidence

Unity 6000.6.0f1 · URP 17.6.0. Linux player `~/ccf-builds/PlaytestFixes4-20261228/CCF-S1-20261228-L122-64de140-Linux-x64/CCF.x86_64`. Verified all 187 manifest sizes and hashes.

| Local run | EditMode | PlayMode | Vulkan subset |
| --- | --- | --- | --- |
| L119 | 911/911 | 4/4 | Not repeated |
| L122 | 909/909 | 5/5 | 221/221 |

No skips. Twenty old case names left and 18 entered, including replacements for retired grip and preview tests. Three assemblies compiled with the same 272 warning lines after normalising line positions. Zero compiler or shader errors. The existing whole-pack checksum warning remains. Every required art file matched.

Evidence under `~/ccf-scratch/unity-3d-playtest-fixes4-20261228/` includes the following.

- `logs/base-*.xml`, `logs/pass4-*.xml` and `logs/verified.txt` record the gates. The old preview forced renderers off. Solidity and waypoint regressions failed against L119 in `logs/before.xml`. Reintroducing hidden meshes, depth testing, inverted auto-show or E opening Map failed five cases in `logs/fault.xml`. Suppressing raised-tablet rings failed both settings cases in `logs/fault6.xml`. Both fault patches were reverted before qualification.
- `shots/` holds 720p and 1080p captures. Look for `marks` for Q, focus, tablet and Settings, `first` for M and objectives, `second` for crown checks and `ground` for gap and shade. Each `play/runs/<run>/` contains Player.log, inputs, walk changes and the returned map.
- At both sizes the disposable 2D host from `f8ecdf3a3` returned Crop 68, Habitat 86 and Fell 73 in the two-rack demo, seed 20261. Scenario 1 used host-prepared visits at years 4 and 8. Stage 2 returned Fell 96 for earlier Crop 99. Stage 3 stayed read-only. The private Xwayland test sent Alt+Tab and transferred real focus, including releasing W in the other window. Global shortcuts were disabled, so the desktop task switcher itself was bypassed.
- All ten completed L122 walks exited cleanly with zero player exceptions. See `logs/returns.txt` and 100 reviewed captures. The extra `paint` walks show white triangles attached through Q and both lenses. Contrast is lower on pale beech bark.
- Two L120 pilots crashed when their separate display stopped. Later runs supervised the display through player exit. The long batch received SIGTERM during the extra 1080p paint check. Its partial evidence is in `pilots/interrupted/`. The repeat used a fresh host and display.

## Scope and next step

Changes under `Assets/ForestPrototype` cover the rack bridge, walk UI, shader, styles and tests. The two preferences use PlayerPrefs. No changes to simulation, saves, reference stands, packages, scenes, prefabs or tracked settings. Scenario 2 basal area availability remains out of scope.

The 2D owner should update `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js` line 111 from T to Tab and align old map labels with Stand Map. No host logic change was needed. Review L122 before any integration.
