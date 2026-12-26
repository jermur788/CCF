# Walk loading title and spray grip

Local implementation on `feat/unity-3d-loading-and-hand-thumb-20261226`. Base and task context `84086194b14ff07eb0138691e3c4738f712b5042`. Title commit `f0375dec273c8bd3a3b52bbb40d7a647e471c1b0`. Grip and test commit `bfb41e9e737fbc7273620b16c5bf6d2e54acd8bb`. Final stylesheet and tested commit `503e76fb1d8db01d65afab349cecf554951c88b4`. Independent review and integration remain outstanding.

## Player-facing changes

The native splash and first UI frame use the same replacement 2560 × 1440 `CcfOpeningTitle.png` under `Art/WoodlandUpgrade/Splash/Resources`. THE and its gold rule sit above Continuous. Cover and FORESTER step to the right by 4.2% of the painting width per line. The baked “Loading the woodland…” label and live rounded track start at 19.7%. The track spans 29%, is 0.4% high and ends 12.6% above the bottom, all measured against painting width. `UI/StandaloneSessionMenu.Walk.cs` and `UI/Resources/ScenarioOneUi.uss` handle placement and appearance. Existing progress stages and fade timing remain intact.

The spray grip uses the same `Art/HeroTools/Models/fp_hand_R_spray_static.fbx`, with the thumb less curled around the ribbed cap. Only the two outer thumb joints were reposed. Skin weights also move the adjacent web. The wrist, thumb base and index fingertip retain their original pose. The tablet grip holds a flat edge with the nail facing out, so it was left alone.

All six project changes are under `Assets/ForestPrototype`, including `Editor/RackFirstWalkTests.cs` and `Editor/RackHandTests.cs`. No changes to prefabs, scenes, materials, texture maps on the hand, import settings, packages, reference stands, simulation, saves, controls or bridge protocol. The existing picture GUID `8dee801396634ef2b0233b1ade2d01ac` and spray mesh GUID `7fa55f47f5fd64f04a1dbc3871a16fda` are unchanged.

## Title source and comparison

The source is the approved V4e early-autumn painting (`ccf-intro-page-0-title-2560x1440.webp`, introduced at `fe40e8f3e`) and title styles at 2D commit `837a67863c6f4f61640952eb6cd8648adc689874`. The external render used the opening veil and page-zero heading from `multi.html`, the title preparation from `intro/intro.js`, and the two project stylesheets. Chromium rendered the bundled Figtree and Newsreader Roman variable fonts with the supplied weights, tracking, shadows, optical size and diagonal shade. The two OFL 1.1 texts are beside those WOFF2s in `intro/fonts`. Only rendered pixels enter Unity. The quote and Continue control belong to the browser. The PNG omits the bar so progress stays live.

The comparison uses local Chromium renders of the actual browser title markup at each viewport. The browser's default “Loading the simulator…” and the walk's “Loading the woodland…” have different widths. The comparison renders use the latter wording on both sides to measure typography. Unmodified wording renders are also in the evidence store. The browser bar was held at 40% for reference. Unity's fill advances during loading.

Largest absolute difference in pixels across the four edges of each ink bounding box, measured at capture resolution before creating the JPEGs. The bar comparison uses the whole track. The overlay uses red for Chromium and cyan for Unity. Shared pixels are white.

| Viewport | THE and rule | Continuous | Cover | FORESTER | Loading label | Bar |
|---|---:|---:|---:|---:|---:|---:|
| 1920 × 1080 | 1 | 1 | 1 | 1 | 2 | 0 |
| 1280 × 720 | 1 | 1 | 1 | 1 | 1 | 0 |

The measured tracks start at (378, 830) and (252, 554), with extents 557 × 8 and 371 × 5 pixels. The native splash and UI have identical title bounds in both windows. Small differences from browser rasterisation are expected when Unity resamples a fixed PNG.

At 1440 × 900 the browser centres a 1440 × 810 stage between dark bars. Unity keeps its existing native centre crop, an effective 1600 × 900 picture cropped 80 pixels on each side. Its track starts at (235, 692) and spans 464 × 6 pixels. All words fit and stay still through the transition. Switching only the UI to letterboxing would move the painting and title after the native splash.

## Thumb measurement and source

The original workshop spray FBX matched the tracked asset byte for byte. The right hand comes from the CC0 Blender Studio Human Base Meshes 1.4.1 realistic male scan, with project skin details, materials, sleeve and rig. The workshop source was copied into the external evidence store. Blender 4.5.9 applied the pose to the existing scan rig with volume preservation and contact correction, then exported the static mesh at the can pivot. In the copy, `fixed2.json` holds the final bone transforms. The middle thumb joint uses local flexion, abduction and twist of −5.326°, −5.302° and −6.292°, and the final joint uses 26.951° local flexion. These local rotations differ from the bend measured on the resulting skin.

| Measurement | Before | After |
|---|---:|---:|
| Middle and outer bone lengths in mm | 33.41 / 25.09 | 33.41 / 25.09 |
| Outer segment width in mm | 21.37 | 21.35 |
| Field Frame middle / outer / width at 1080p in pixels | 66.1 / 37.0 / 33.6 | 65.8 / 42.4 / 33.8 |
| Minimal Sight middle / outer / width at 1080p in pixels | 73.3 / 44.7 / 33.8 | 72.2 / 49.2 / 33.8 |
| End bend from the workshop measurement | 37.8° | 21.6° |
| Outer pad vertices within 1 mm of the can | 52 | 30 |
| Deepest sampled skin point inside the tool in mm | 0.908 | 0.718 |
| Index pad distance to trigger in mm | 0.004 | 0.004 |

The scan's open thumb has the same 33.41 and 25.09 mm bone lengths and a width of 21.65 mm. Width is the largest span across a narrow slice at mid-segment. The 3D outer-to-middle ratio stays at 0.751. The original issue was foreshortening. Projecting the joints through the fully raised 75° game camera gives a Field Frame ratio of 0.561 before and 0.644 after. The outer segment projects about 14% longer. The imported-mesh regression uses three stable UV landmarks on the skin, which give a slightly different ratio than the joint centres.

The workshop visibility report samples no tip vertices on either imported rig, so its zero tip count is inconclusive. A separate ray check used the scan's outer 4 mm and a fixed patch on the nail side against the hand and can at game-camera positions. In the Field Frame, 67 of 164 tip samples were visible versus 60 before, and 95 of 107 nail-side samples versus 83 before. This supplements the rendered checks.

`verify_all.py` reported PASS (380 PASS lines including the overall result) and all 36 negative controls behaved as expected. `measure.py` passed, sampling 36,384 points on 2,274 nearby skin triangles. No vertex was more than 0.5 mm inside. The index tip has 12 vertices within 1 mm of the trigger. Static FBX inspection confirmed exact UVs, pivot, materials, texture references and 19,590 triangles. The generic absolute document placeholder was replaced by a relative filename in three FBX metadata strings before the final reimport checks.

## Verification and limits

Unity 6000.6.0f1 compiled with zero C# errors. Existing obsolete API warnings remain. The full EditMode suite passed 742 of 742 with no skipped cases. The four additions cover the track at all three sizes and thumb projection on the imported mesh. The Linux Vulkan player is `LoadingThumb-20261226/CCF-S1-20261226-L84-503e76f-Linux-x64/CCF.x86_64` in the build store. All 187 package manifest hashes matched. L83 exposed tapered ends and an overly bright track in the linear renderer. The last stylesheet commit limits the radius to half the panel track height and compensates for linear blending. L84 replaces the discarded L83 candidate.

Both 16:9 runs used separate disposable sessions on a copy of the real 2D host built from the same 2D commit as the title. In Rack 1 free marking, equip each can while standing, walk towards tree 55, aim at the stem and spray with the left button. C marks a Crop Tree, H a Habitat Tree and X a tree for felling. U must clear each draft mark before the next colour. The host confirmed all six applications and undos. The tip remains visible against the cap, with no visible gap, sinking or smear in the nail and creases. R cycles the display modes, T shows the unchanged tablet, and F10 returns to the Woodland Map. The 16:10 run checked the launch and return only. All three final runs exited 0 with one unlock, no residual proposals and zero Player.log exceptions. The stripped depth-of-field and Panini shader warnings were also present in the baseline player.

Raw evidence is in `Unity3D-LoadingThumb-20261226` in the verification store. See `logs/final.xml`, `logs/final.log`, `logs/build84.out`, `title/offsets-*.json`, `hand/reports`, `hand/proportions.txt`, `hand/sight.txt` and `runs/{beforeHD,verifiedHD,final72,finalWide}`. The before player was L82 at `57b282b6a`. The three final runs contain 150 raw captures including start-up and spray sequences. Earlier interrupted captures are excluded. The final Editor wrapper was interrupted during testing. The same Editor finished after the lock was reacquired, with a successful completion line and full XML results. A negative-control report retained a truncated test path. Redacting it and rerunning the export verifier cleared the privacy check. The temporary licence copies were removed. All verification players and private hosts exited.

These checks cover Linux and the stated viewports. Other platforms, extreme aspect ratios, a separate PlayMode suite, performance benchmarking, save/load and harvesting were outside this check. The developer build tooling restored its temporary settings and files. The approved owner playtest session was not used.

## Pictures

1. [Opening before and after](01-opening.jpg)
2. [Browser and player at 1080p](02-title-1920.jpg)
3. [Browser and player at 720p](03-title-1280.jpg)
4. [Title and track overlays](04-overlay.jpg)
5. [Native splash and live bar at 16:10](05-crop.jpg)
6. [Three grips before and after](06-grip.jpg)
7. [Standing, aiming and spraying at 1080p](07-colours-1920.jpg)
8. [Standing, aiming and spraying at 720p](08-colours-1280.jpg)
9. [HUD modes and the unchanged tablet](09-walk.jpg)
10. [Blender close-ups of the old and revised poses](10-profile.jpg)
