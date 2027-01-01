# Opening the woodland in 3D…

Feature branch `feat/unity-3d-loading-screen-match-20270101` starts at `93c1ca21118e548f8d69d3fa3863a2b3de8db7fb`. Code and player use `8fb51f3521be471777fd9e2f509c94dff21d82f9`. This handoff is a separate documentation commit. Independent review, integration and owner acceptance remain open.

All evidence paths below start at `~/ccf-scratch/loading-fix-20270101-evidence/`. The base player reports `9373b7b8310df620b36526d789acaa7c4ae459ca`, which differs from the base only by the Task 3 handoff.

## What changed

Short source paths are relative to `Assets/ForestPrototype/`. New tests are in `Editor/RackFirstWalkTests.cs` and `Tests/PlayMode/RackWalkPlayTests.cs`.

- The sustained washout in the older player was already corrected in `18d8dd133`. The base painting already includes the browser's contrast 1.08 and brightness 0.925. The bridge opens with a cut to the walk. The 0.6 s fade still belongs to the standalone non-bridge walk. This change adds no colour correction, bloom, tint or overlay.
- The old wording was part of the picture. The only image replaced is `Assets/ForestPrototype/Art/WoodlandUpgrade/Splash/Resources/CcfOpeningTitle.png`. Both the native landscape splash and the UI Toolkit opening use it. Its metadata and GUID `8dee801396634ef2b0233b1ade2d01ac` are unchanged. No other old loading string was found under Assets. The separate `CcfOpeningLandscape.png` painting is unchanged. The existing progress track, fill and centred crop stay in place.
- Rendered the actual Stand Map loading screen in Chromium at 2560×1440 from read-only `origin/integration/2d-sim` at `1a52ffbe87f453e874cfee1b78fc167bbabaac1f`. The capture harness serves the archived HTML, styles, intro module, quote bank, paintings and fonts through Playwright request interception. It calls the page's own `initIntro` and `showLoadingScreen` with “Opening the woodland in 3D…” and waits for the fonts and painting. The digest of `title-1440.png` is `bfef31f47d57f46e7f593b8ed70f447409dc60f077c3df150ae55a568d4c0ddc` (SHA-256). The quote, progress and dialogs are hidden for that capture. The unmodified browser comparison captures retain the moving bar and quote. See `bake-gl.log` for the label's Figtree weight 500, RGB 201/214/201 and measured bounds.
- The old menu removed the title and attached a visible, unpopulated HUD. Its first data arrived in the next update. Even a fully loaded rack showed the default warning, an empty map panel and budget captions without figures. In `UI/StandaloneSessionMenu.Walk.cs` the bridge now builds the HUD during the guarded startup, before the existing woodland render wait. `Bridge/RackStand.cs` takes the initial sight reading and populates the same HUD as the normal update, without taking input. `Bridge/RackWalkHud.cs` keeps the HUD behind the title and invisible until populated. Visibility keeps layout measurements available. Closing the menu leaves the HUD active. The genuine partial-rack rule in `RackTopLine` is unchanged.

## Why the recorder showed black and sky

The issue reproduced on the base in three 40 fps raw X11 recordings, two rack walks and one observe walk. All three sampled black after the splash. `base-3-rack/rec.mkv` also sampled sky. It even caught the empty menu card and dim backdrop under the title. The camera's mask hides objects during startup but leaves the skybox. Sampling during a draw can therefore pick up sky, sky plus the menu, or the finished title.

To distinguish a presented frame from an intermediate buffer, two recorders ran on the same player at once. One read the bare Xwayland display used in the original rig. The other recorded the output of the KWin compositor displaying that exact surface on a second private display. Compare `rec.mkv` and `trace.csv` with `present.mkv` and `present.csv` in `paired-*` and `pairedhi-*`. All five direct reads saw black. None of the five corresponding compositor recordings lost the title before the walk. In `pairedhi-3-rack`, direct frames 202–214 were black and frame 224 was sky with the empty card. At 3.40 s the compositor still showed the title and progress. See `sky.png` and `displayed.png`. The first unfinished HUD really did appear on both outputs, including frame 225 in `paired-1-rack/present.mkv` (zero-based).

The Unity log shows the Vulkan swapchain resetting between the first two UI frames. In scratch probes, forcing v-sync did not eliminate raw black samples. Reading two patches in Unity at each end of frame returned title colours throughout the hold on both walks. The readback itself changes timing. The paired recordings are the stronger evidence. The black and sky in the original recording method are intermediate X11 buffer reads. There is no evidence of a separate black or sky frame reaching the compositor, or that a native splash delay would help. No forced GPU readback, v-sync override, extra timer, camera setting or ProjectSettings change ships. A raw capture upstream of the compositor can still show those artifacts. Exact driver scheduling and every monitor refresh were not measured.

## Checks on the player source

Unity 6000.6.0f1 on Linux, Vulkan, one Editor or player at a time under the shared lock. Used the Task 3 gate and builder, private configuration, copied settings mounted over the originals for Unity, and a private copy of the derived fixtures. The isolated test preferences had automatic competitor display off.

- Compile passed, zero errors. The Editor reported 532 C# diagnostics including repeats against 549 in the previous compile. The independent recompile of all three assemblies gave the same 272 normalized warning lines as the base, byte for byte. No new warnings.
- 277/277 EditMode tests passed with no skips. Counts were 126 RackFirstWalkTests, 57 RackTabletFitTests, 47 RackTabletLookTests, 28 RackTabletTests and 19 RackGuidePanelTests. 20/20 PlayMode tests passed, including 17 RackWalkPlayTests and three RackBranchesPlayTests. The Task 3 base had no failures in these suites. All previous test names were retained. This was a targeted EditMode run and the entire PlayMode suite.
- Negative controls in `logs/red/` failed on the previous PNG hash, the visible default HUD, and a HUD drawn over the title. The initial display-based fix also broke both ClearPin toolbar measurement tests. The final change uses visibility and keeps the original toolbar tests intact. In `logs/removed/` the revised visibility assertion failed with the old HUD source mounted over the new one. The final test checks the actual warning for a partial map, its removal on complete data, the hidden empty budget and pause hiding. The PlayMode check builds the real title, adds and populates a HUD and confirms the topmost element, screen coverage, opacity and texture before removing the title. See `logs/final/`, `logs/final.norm` and `logs/matrix.txt`.


## Player and launch evidence

Linux x64 export `~/ccf-builds/LoadingFix-20270101/CCF-S1-20270101-L01-8fb51f3-Linux-x64/` passed the package checks. The `CCF-Linux-x64` link points to the same player. The builder checked 187 files before writing the manifest. The B07 pack's overall checksum differed as in Task 3. All six required files matched. Manifest SHA-256 is `6a251af3cb2d0c0b01fc420cc84b0223b6b1f724219246c7bf0e9ba3b16890ff`. Unity’s build-time serialization changes were recorded outside Git and restored. The sorted file digest before and after the launches was `680a0853a32ff15a2e0703d1287263d7ac0fb06ed625c2a391b4ce29880e6cef`, computed at the package root with `find . -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum | sha256sum`.

The launch harness used Task 3's existing Stand Map server and isolated Scenario 1 replica sessions. It registered a free rack walk, an observe-only introduction and a guided rack walk through the real bridge. The player received the same bridge switches as the launcher. These checks cover the player and live data handoff. They did not click through the full browser tutorial or replace the desktop launcher.

| Evidence folder | Frames in recording | First splash | First walk | Mean fps | Longest sampling interval during hold |
| --- | ---: | ---: | ---: | ---: | ---: |
| `final1080-1-rack` | 344 | 57 | 295 | 44.5 | 55 ms |
| `final1080-2-observe` | 523 | 45 | 474 | 44.4 | 98 ms |
| `final1080-3-guided` | 387 | 41 | 338 | 44.8 | 31 ms |
| `final720-1-rack` | 674 | 54 | 622 | 38.3 | 2569 ms |
| `repeat720-1-rack` | 717 | 39 | 666 | 44.1 | 140 ms |
| `final720-2-observe` | 329 | 42 | 277 | 44.8 | 23 ms |
| `final720-3-guided` | 293 | 42 | 241 | 44.8 | 22 ms |

- Each folder contains a lossless `walk.mkv`, raw BGR frames with identical consecutive samples stored once, `frames.csv` with actual sample times, `trace.csv` with zero-based frame numbers and metrics, a sheet of distinct frames, `Player.log` and window state. Video playback uses the mean rate. The timestamp trace captures uneven intervals. The first 720p rack run had a long interval between identical native splash samples 383 and 384. The table includes the repeat. Sampling cannot exclude changes between observations.
- All 3,559 decoded video frames matched the original BGR0 samples byte for byte, including 292 standalone frames. See `verified-frames.txt` and `repeat-verified-frames.txt`.
- Across 3,267 bridge samples, 2,593 title samples followed by 354 woodland samples were checked from the first splash onward. Zero black, sky, intervening menu or returning title samples. Each title sample was compared at 160×90 against the quote-free browser render at the same aspect. The maximum mean absolute RGB error including progress was 1.373/255. Checked first frames visually and compared the warning, budget and blank map regions on every woodland image against the old unfinished HUD and the first ready frame. See `region-check.txt` and `summary.txt`. No premature warning or empty controls. Tests supplied partial map data directly. Live server sessions used complete racks.
- 1920×1080 runs used a dedicated KWin desktop, `-force-x11 -screen-fullscreen 1` and compositor capture. KWin marked each CCF window full-screen and focused. Excluded two setup attempts. One stopped before the splash and the unconfigured display paused without focus at 4%. 1280×720 used the windowed player on a matching private display. The extra `physical/` run used the actual full-screen desktop and Spectacle. The native splash matched the recorded full-screen splash exactly. The only changed live title pixels were within the progress bar (x 452–912, y 830–837). This extra run has stills only.
- `final720-4-solo/` covers the non-bridge opening through the existing fade into the stand. All nine completed new-player launches exited normally with zero Player.log exceptions. Private audio output was unavailable in the managed virtual session. Audio was outside scope. No save/load, marking, performance or other aspect-ratio qualification was attempted.

## Visual comparison

These images use the real browser on the left and Unity on the right, with both halves unscaled. Both halves were checked byte for byte as RGB against their individual captures.

| Evidence | Native splash, shared art | Live title, shared art | Live title, whole frame |
| --- | ---: | ---: | ---: |
| `01-side-by-side-browser-vs-unity-loading-1080p.png` | 1.402 | 1.407 | 2.019 |
| `02-side-by-side-browser-vs-unity-loading-720p.png` | 1.947 | 1.924 | 2.551 |

Values are mean absolute errors over the RGB channels in 8-bit levels. Shared art uses the upper 58% to exclude the quote, loading label and progress. Mean signed shifts there for the live title were (+0.436, +0.382, +0.553) at 1080p and (+0.776, +0.734, +0.950) at 720p. No broad brightness lift was observed. The browser's quote and moving band contribute to whole-frame differences. `03-walk-open-no-marks-unavailable-1080p.png` is frame 295 from the first full-screen run.

For a player check, open Rack 1 from the Stand Map and watch the transition to “Opening the woodland in 3D…”. The quote leaves with the browser. The title stays opaque as progress advances, then gives way to the woodland with the year, rack, compass and tree information already populated. Repeat in observe mode and the guided walk. On a genuinely partial rack the appropriate warning must still be readable. No tutorial prose, protected stand data, packages or project settings changed.
