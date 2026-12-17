# Woodland walk · implementation handoff

> **B06 replaces B05. Start with [the B06 repair note](B06-REPAIR.md).** B05 contains private account IDs and must not be shared. This page records the original art work and the B05 checks. Where it describes the title screen, the tutorial, the map or the Windows package, the repair note takes over.

The biggest change is at head height. The rows have gaps between the lower branches, a shaded side you can see into, and bark with relief at arm’s length. [Compare the eight matched camera views](before-after/index.html). The same fresh stand now draws faster when looking up or across the headland. The straight track costs an extra 2.31 ms per frame in Play Mode.

**B06 is ready for private native Windows testing and independent review.** The feature and handoff are committed locally. The GitHub copy and integration are pending. Native Windows frame rates, colour and mouse input still need a Windows laptop.

| Record | Value |
| --- | --- |
| Qualification date | 17 December 2026 |
| Task and role | Unity forest visual overhaul, local implementation and focused qualification by Codex |
| Feature | `feat/unity-forest-visual-overhaul-20261216` |
| Base and context | `origin/main` at `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Linux Player and first three Editor runs | `d14192aeefdc0fa664a5fc22716cb2822ebc2f83` |
| Windows source and three further Editor runs | `4870656709b4cf89520326bc0ff90087b670e35a` |
| Windows player, withdrawn | `CCF-S1-20261217-B05-4870656` · Windows x86-64, Mono, Unity 6000.6.0f1 |
| Withdrawn B05 ZIP | `CCF/Builds/Unity-Visual-Overhaul-20261216/CCF-S1-20261217-B05-4870656-Windows-x64.zip` plus the adjacent `.zip.sha256` |
| B05 ZIP SHA-256 | `37371bb038b6fa804872d1332e482e633dd75b25e0e3dce1a8195fe5a0f5e3c2` |
| Evidence root | `CCF/Verification/Unity-Visual-Overhaul-20261216/` on Files. The selected path-free evidence is attached here. |
| Private review copy | `CCF/Bundles/Unity-Visual-Overhaul-20261216/woodland-review.bundle` on Files. The bundle requires the pinned base and includes the evidence revision. Keep it private. |
| Handoff | `Docs/Handoffs/Unity-Visual-Overhaul-20261216/HANDOFF.md` · use `git log -1 --format=%H -- Docs/Handoffs/Unity-Visual-Overhaul-20261216/HANDOFF.md` for the evidence revision |

The Windows source differs from the measured game by four build or verification files and the Windows Player font fallback in two HUD files. Removing the Windows Player conditional blocks leaves the Editor and Linux sources the same as the measured game. The evidence commit changes handoff files only. The Player carries its own immutable build source SHA. No verified current Step A build was available in the checked locations, so the permitted pinned main revision was used. Existing packages were left in place.

## First checks

1. Run the [ZIP check](REPRODUCE.md#verify-the-zip-first) and extract the complete package into its own folder. The ZIP is 577.6 MiB. Allow about 1.3 GiB for extraction.
2. Follow the [five-minute walk](windows/TesterREADME.md). Check that the title, marks and F10 are readable. Compare the track, sky, needles and gate with the original PNGs at the same viewing angle. Start at 1280 × 720 for the closest match.
3. Keep the existing forest safe. A second install can still use the same local save directory. A walk requires no save. Use an isolated profile for a save test.
4. For an independent high-effort review, start a fresh thread on a model that is not Claude, because Claude made the B06 repair. Compare the pinned base with the B06 build source. Prioritise trunk alignment and pruning, marks after reload, changes of detail in motion, older stand presentations, the asset register and native Windows behaviour. The reviewer should report findings against the build SHA. No independent review has been claimed.

## What changed on the walk

The [ranked plan](VISUAL-TRIAGE-PLAN.md) was recorded with the original captures at `d66ab391` before production work. [Drag the comparison divider](before-after/index.html) or open the [original PNGs](before-after/before/) and [new PNGs](before-after/after/). The eight pairs use the same [camera poses](before-after/poses.csv), 75° vertical field of view, 1280 × 720 render target, new forest and quality setting. The full evidence set contains three extra poses. All eight final PNGs [matched byte for byte](checks/matched-views.txt) across three initial Play Mode runs and three more on the exact Windows build source. View 09 looks back through the entrance from beyond the player blocker. All other pairs are from inside.

| Priority | What made a difference | Limits and trade-offs |
| --- | --- | --- |
| 1 · Trees | Three locked Pass 7 Sitkas break up the repeating combs. The crown on an edge form favours the opening. Bark 006 adds colour, normal and roughness detail. Stable tree IDs vary yaw, exposure, warmth and bark offset. Back faces get diffuse sky light and a little transmitted sun. | The starting stand has 1,162 interior, 163 edge and 19 open forms. Needles still use clipped sprays. At close range you can see individual cards. |
| 2 · Track and floor | Matte Sitka needle litter, two differently sampled scales, the existing soil image, root shading and a worn margin replace the straight orange edge. Mesh height follows the workshop relief. | Surface displacement is limited to −9 to +24 mm. Original ground and path boxes still handle movement. The rack overlay remains above the new surface. |
| 3 · Small detail | Cones, twigs, fallen sticks and moss cushions provide scale. Fronds and brambles use the recorded habitat positions. The mushroom children are smaller, with unchanged triggers. | No fake harvests or extra saplings. No change to species counts or forest dynamics. Small details are instanced close to the camera. |
| 4 · Edge and later years | Stone banks and spring hawthorn dress the ridges and gateway. Oak and beech keep their collision-aligned stems and use Pass 5 bark and normals. | The gate stays shut. Blossom is a visual choice. Tree ages and season rules are unchanged. |
| 5 · Light | Warmer directional sun, cooler sky fill, soft distance mist, a cloud sky and camera FXAA put the rows at different apparent distances. | The [CC0 cloud sky](PROVENANCE-AND-LICENCES.md#source-register) was the single new art download after comparing the initial solid sky and local options. The scene keeps its existing renderer. No new package, light bake or terrain system. |

### How the presentation fits the simulation

- [PlantationTreeVisual](../../../Assets/ForestPrototype/PlantationTreeVisual.cs) uses [WoodlandSpruce](../../../Assets/ForestPrototype/WoodlandSpruce.cs) for unpruned plantation trees under 20 m. Height and crown axes share a soil pivot. The shader fits both halves of the central stem to the recorded diameter at 1.3 m. The existing physical capsule, branch contact registry, marks and pruning history stay on the original tree. Low obstructing wood is still shown within walking reach.
- Pruning switches to the existing branch assembly so cut branches actually disappear. Older and juvenile stages keep their own shapes. [SitkaFoliage](../../../Assets/ForestPrototype/SitkaFoliage.cs) shares the upgraded surfaces across compatible existing displays. Expect a silhouette change at the stage transition. The preview in Edit Mode remains the old forest.
- [WoodlandFloor](../../../Assets/ForestPrototype/WoodlandFloor.cs), [WoodlandScatter](../../../Assets/ForestPrototype/WoodlandScatter.cs) and [WoodlandBanks](../../../Assets/ForestPrototype/WoodlandBanks.cs) follow the current stand width, path revision, clearing and headland. They use independent random seeds, share draw materials and add no colliders. The floor is created by StandWorldBoundary. ScenarioHabitatVisuals supplies the existing moss, frond and bramble sites.
- [ForestTest](../../../Assets/Scenes/ForestTest.unity) is the only existing scene edited. Changes are confined to light, sky, fog and the camera's URP data. The [woodland art directory](../../../Assets/ForestPrototype/Art/WoodlandUpgrade/) adds 100.29 MiB across 16 converted mesh files, 28 images including the HDR sky, two shaders, 14 materials and ten prefabs, plus Unity metadata. Existing workshop, art and reference files were left intact. [The file register](ART-FILES.csv) and [commercial authorisations](PROVENANCE-AND-LICENCES.md) cover the inputs.
- The separate Deadwood and Regen workshop archives were unavailable in the accessible packs. Existing CCF cuts, logs, juvenile trees and undergrowth were retained. Stumps and fresh [fallen logs](../../../Assets/ForestPrototype/ScenarioOne/ScenarioFallenLogVisual.cs) now reuse the new bark at a darker exposure. The original end grain and decay treatments remain. No unverified substitutes were imported.

## Standalone walking performance

I ran the private Linux L02 diagnostic Player at `d14192aeefdc0fa664a5fc22716cb2822ebc2f83` on the laptop display, with the HUD and mini-map visible. The last row holds W through the New Input System until the player travels 35 m along the headland. The other three rows pan the same routes as the Editor check. The first 36 frames of each route and image capture are excluded. The sample count and one camera render per measured frame were checked. Each column pools every measured frame at that resolution.

| Route | 720p ms | FPS | p95 ms | 1080p ms | FPS | p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Track | 15.91 | 62.8 | 22.96 | 21.98 | 45.5 | 33.44 |
| Canopy | 16.66 | 60.0 | 24.56 | 24.89 | 40.2 | 34.44 |
| Headland | 17.95 | 55.7 | 26.30 | 23.81 | 42.0 | 32.97 |
| Walk with W | 15.14 | 66.1 | 22.24 | 20.51 | 48.8 | 29.28 |

Each 35 m walk took about 8.75 seconds. The three 720p walks covered 1,736 frames at [66.9](frame-times/direct-720.txt), [64.8](frame-times/direct-720-recheck.txt) and [66.5 FPS](frame-times/direct-720-final.txt). The two 1080p walks covered 854 frames at [47.8](frame-times/direct-1080.txt) and [49.8 FPS](frame-times/direct-1080-final.txt). Start at 720p on similar hardware for more headroom. The 1080p runs preserved more needle detail at higher frame cost.

The [second 720p walk](frame-times/direct-720-recheck-walk-ms.csv#L182) had two slow frames together at about 2.9 seconds, 79.31 and 111.09 ms. Neither the first nor the third 720p walk exceeded 30 ms per frame. The slowest frame in the two 1080p walks was 62.80 ms. The 2-second Editor pause did not appear in the Linux Player. Check these sections on the Windows laptop before judging frame pacing.

On the same executable, the [isolated 720p desktop](frame-times/linux-720.txt) gave 25.6 FPS walking and the [isolated 1080p desktop](frame-times/linux-1080.txt) gave 14.7. The nested Xephyr display involves a different presentation path. Direct display runs were therefore used for the laptop estimates. The [focused Game view](frame-times/game-view.txt) also used a nested desktop. It averaged 48.64 ms per frame over 34.98 m, with 220 instanced draws for 4,760 instances in the sampled frame. Its controls check is valid. Its timings have the additional Editor and display overhead.

The first private Player timing attempt requested Start during cold startup. Its check stopped before measuring anything. The private test now waits for the real title card. No timing, capture or test script is staged in the Windows release.

## Play Mode performance

### Why distant trees use less geometry

The first run put the [full-detail trees](frame-times/full-detail-spruce.txt) at every distance. The headland fell to 16.9 FPS and the canopy to 21.2 FPS. That triggered the distance reduction. The close tier keeps the workshop sprays. Two more levels keep subsets of complete sprays and lighter supporting wood. The [first run with distance levels](frame-times/lod-spruce.txt) recovered to 44.9 and 82.7 FPS respectively.

[Crossfading whole crowns](frame-times/crown-transitions.txt) made the headland much slower, so the final crowns switch directly. A transition can still show when sweeping across distant rows. Low contact wood fades independently. In a separate [paired shadow check](frame-times/distance-shadows.txt), dropping only the last tier as a caster brought the headland from about 18.4 to 16.6 ms. That tier still receives shadows. The two closer tiers cast and receive them.

The [floor](frame-times/floor.txt), [banks](frame-times/boundary.txt), [daylight](frame-times/daylight.txt), [frond variants](frame-times/frond-comparison.txt), [bramble variants](frame-times/brambles.txt) and [camera smoothing](frame-times/anti-aliasing.txt) each had intermediate runs. These are engineering comparisons at successive revisions. Do not add their differences together.

### Measurement conditions and frame times

All timing runs used the Linux laptop, NVIDIA GeForce GTX 980M, Vulkan and PC quality. The matched Editor routes use the live player camera with one URP render per frame, VSync off and no target frame cap. The probe records elapsed time between frames, including engine work. It excludes image capture and the first 36 frames of each route. The before run contains 180 samples per route. The after figure pools six runs of 180 frames per route, for 1,080 frames per route. FPS is 1,000 divided by mean milliseconds, and p95 is the frame time that 95% of samples met or beat. [CSV files](frame-times/) contain one frame time in milliseconds per line, in capture order. The 1080p Editor sweep is one further run. The headland was the most expensive view at this resolution, reaching 52.01 ms at p95. The first three 720p runs averaged 14.05 ms on the track, 12.19 ms in the canopy and 17.49 ms at the headland. The next three runs used the exact Windows build source in the Linux Editor.

One canopy frame took **2,030.23 ms**. It is [sample 119](frame-times/windows-source-crowns-ms.csv#L119) of the [fourth run](frame-times/windows-source.txt). The Editor reported no associated error. This was the only frame over 100 ms among the 3,240 measured 720p frames after the change. The [fifth](frame-times/windows-source-2.txt) and [sixth](frame-times/windows-source-3.txt) runs did not reproduce it. The comparison retains the full pause. Its cause is unknown.

These measurements describe steady walking and panning. They do not measure startup, save or year-advance stalls. The focused Editor Game view, the camera timing pass and the standalone Player have different overheads. Only compare like-for-like rows.

| Route | Before ms | FPS | p95 ms | After ms | FPS | p95 ms | Time change | After means by run, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Track | 12.20 | 81.9 | 17.44 | 14.51 | 68.9 | 23.17 | +18.9% | 14.06, 14.05, 14.04, 16.60, 14.08, 14.25 |
| Canopy | 27.97 | 35.8 | 52.43 | 14.35 | 69.7 | 20.57 | -48.7% | 12.52, 11.97, 12.10, 24.65, 12.56, 12.30 |
| Headland | 32.22 | 31.0 | 49.10 | 17.62 | 56.8 | 26.67 | -45.3% | 17.29, 17.26, 17.93, 16.69, 18.26, 18.28 |

| 1080p route | Mean ms | FPS | p95 ms |
| --- | ---: | ---: | ---: |
| Track | 14.82 | 67.5 | 22.19 |
| Canopy | 14.59 | 68.5 | 25.40 |
| Headland | 27.32 | 36.6 | 52.01 |
| Long walk | 18.33 | 54.6 | 26.48 |

## Checks on the playable forest

- [Geometry](checks/geometry.txt) and [lifecycle](checks/lifecycle.txt). All 1,344 trees kept both ground pivots at zero. Using the three original GLBs, live transforms and shader scale, the largest error in the 24-point mean diameter at breast height was 0.6968 mm, at most 0.363%. Height and crown radius differed by at most 0.0024 mm and 0.0010 mm respectively. The largest natural stem-centre offset at breast height was 20.53 mm. These checks cover full-detail geometry. The simulation owns the dimensions and collision proxy.
- [Controls](frame-times/game-view.txt). The New Input System drove a focused Game view. W moved the controller and stopped 0.408 m from the axis of P0910. A separate direct push stopped 0.399 m from the axis. X showed a removal disc at ground level. C showed the blue crop band. Both toggled off. F10 paused the game, isolated input and restored walking. An isolated F5 save and F9 load restored the marked tree and original world using the existing version 24 format.
- Two calls to Fell yielded one felling event and one visible stump. Pruning to 2.5 m removed branches and selected the cut assembly. A reloaded forest had identical tree angles and tints. Fresh logs, original cut faces and decayed logs were present together at year 20.
- Legacy40 previews at years 20, 50 and 100 each returned to the starting Enlarged80 state, including gate and floor width, with the original world hash `A0E0B2A51CC9274A`. Visual dressing kept the existing approach blocker and added no collision. The protected reference bytes and schedule were never regenerated.
- [Art input checks](checks/art-inputs.txt) cover 44 direct or converted inputs and 13 bank archive hashes. All inspected tree, bank, litter and scatter materials support instancing. Textured foliage used matching preserved mip thresholds and double-sided lighting. [The notes for repeating these checks](REPRODUCE.md) describe all disposable scripts.

The full-resolution Game view evidence is in the private verification root under `input-release/`. Open `harvest-mark.png`, `crop-mark.png`, `session-menu.png` and `stump.png` for the marks, pause menu and cut face. These are Editor captures. The Windows session menu shows the stamped build ID.

### Project verification and two stale fixtures

[Extracted results](checks/stand-checks.txt) include the original failures, reruns, Editor exit codes and script hashes. The stock habitat check passed. The stock headland test passed all 124 checks, including 105 controller-clearance samples, five rack entries, the 42 exchanged stem IDs, modern reload and a legacy v20 load and re-save.

Two additional historical scripts were already inconsistent with the pinned base. Neither tracked script, the save validator nor the game was changed for the following reruns.

| Original run | Disposable test change | Result |
| --- | --- | --- |
| [Enlarged80](../../../Tools/Verification/StandGeometry/Enlarged80Verification.cs) required a v23 capture. The pinned project already writes v24. | [One-line expectation change](checks/geometry-v24.diff) in a private copy. | All 12 groups passed, including the 256-cell map, waypoints, v19 Legacy40 load, deterministic three-year continuation, reference return and spatially separated harvests. The script's historical “v20 Enlarged80 save” log label predates the v24 capture assertion. |
| [Pruning](../../../Tools/Verification/ScenarioOnePruningVerification.cs) wrote current scenario history into a synthetic v9 save. The existing pre-v22 objective-history guard rejected it. | [Legacy fixture change](checks/pruning-v9.diff) removes Scenario One data introduced in v10, turns storms off and explicitly checks that the fixture can be loaded. | Passed, including lift limits, duplicate rejection, order settlement, v24 round trip and v9 pruning reset. No acceptance assertion was removed. |

### Boundaries and storage

All work is on a separate local feature branch and a dedicated worktree with its own Library. The project owner authorised temporary use of Files and an exclusive Unity lock there. Shared was used only as a read source. Existing unrelated changes in the coordination checkout were left alone. No origin branch was written by this task. Up to B05, no settings, packages, simulation equations, save schema, reference archives, lab files or project-context documents changed. Unity's routine importer rewrites were reviewed and restored outside the intended changes.

The [handoff checksum list](SHA256SUMS) covers the original PNGs, proof files and measurements. The [guarded SHA-256 list](checks/unchanged.sha256) covers the original tree, ecology and save sources, reference data and key project files. Its two package entries were updated for B06, which removed one package. Check from the repository root with `sha256sum --check Docs/Handoffs/Unity-Visual-Overhaul-20261216/checks/unchanged.sha256`. The intentional ForestTest Git blob change is `fdeb0f9c8f757549d3f2ae117be909b160bf565f` to `d46d300c0c9431b1ea3a43ad01c6d29984de04dd`. The scene comparison found twelve changed lighting and camera lines and the URP camera component with its reference.

The first Editor import had an Editor Search startup exception. The isolated test profile disables indexing on startup. It is an untracked user preference. The clean baseline and final Play Mode runs had no errors. An unused URP terrain shader gave platform warnings. The ground uses the woodland shader and no Terrain component. The test scripts, generated script metadata, temporary build stamp and local save were absent from the source worktree at handoff.

## Windows package checks

These are the B05 results. See [the repair note](B06-REPAIR.md#checks) for B06.

[Build and archive](checks/windows-archive.txt) · [managed module audit](checks/windows-managed.txt) · [service settings](checks/windows-player-settings.json) · [Windows launch record](checks/windows-walk.txt) · [build instructions](REPRODUCE.md#standalone-timing-and-release)

- Clean committed source, non-development Windows x86-64 Mono, one enabled scene. Unity reported **0 errors and 209 warnings**. Comparison with the baseline found no new project C# warnings. The compiler log primarily contains obsolete Unity API calls. The earlier B04 incremental build reported three warnings. This final build recompiled the Player scripts. The Editor reported three JobTempAlloc notices while closing after the build. They were absent from the final measured walks. Their source is unresolved.
- The [S1B wrapper](../../../Tools/Build/S1B/build_windows.py) builds with the [disposable Editor helper](../../../Tools/Build/S1B/WindowsCandidateBuilder.cs). The verified six-file art set, full 97-file pack identity and commit are stamped into the build. All 158 payload records matched the manifest by path, size and SHA-256. Reading every ZIP member checked the CRCs. The external SHA-256 covers the manifest too. The executable, UnityPlayer and Mono runtime all have AMD64 PE32+ headers. The name and path audit found no workstation paths in the metadata.
- All 72 managed assemblies resolved. **Zero test, diagnostic, Editor or reporting assemblies** were present. There were no dangling managed dependencies, test DLLs, performance test resources, smoke harness, raw workshop assets or player saves in the delivered package. Four package job registration names remain in Unity’s generated startup index. The corresponding Collections test DLLs and all managed references to them are absent. The existing game types RegenerationDiagnostics and MixedSpeciesTestStand remain part of the production assembly. The normal local Player log still identifies the build, machine specifications and resolution. Its custom startup line no longer writes a save path.
- UnityConnect, Performance Reporting, Analytics, Crash Reporting and Insights were disabled. Engine Diagnostics, device statistics, crash upload and automatic Analytics startup were checked off for this build. The standard native crash handler remains available locally. No network behaviour claim is made for the operating system.
- Unity Mono keeps two small engine assemblies named `UnityEngine.UnityAnalyticsCommonModule.dll` and `UnityEngine.UnityAnalyticsModule.dll`. The first defines event data. The second contains settings and session callbacks. Inspection of their methods, imports and references found no send, reporting or initialisation methods. The game assembly references neither. The ZIP check accepts only the two audited SHA-256 values.
- The Windows packaging tests passed 79 checks and the Linux tests passed 47. A separate set of 40 synthetic ZIP cases covered the manifest, PE headers, accidental instrumentation, missing startup symbols, invalid paths and unexpected modules. These checks complement the Player launch.

### Why there were earlier candidates

The first Wine launch exposed empty text on panels when the default font could not load. The Windows-only fallback in [UiKit](../../../Assets/ForestPrototype/UI/UiKit.cs) reuses the already bundled Liberation Serif for the [forest interface](../../../Assets/ForestPrototype/UI/ScenarioOneUiRoot.cs) and [session menu](../../../Assets/ForestPrototype/UI/StandaloneSessionMenu.cs). B02 restored readable text.

A further experiment in B03 requested engine module stripping. The archive passed static managed checks, then crashed in Mono before the title. The log identified missing Adaptive Performance initialisation and descriptor methods. The [Unity Windows Player settings](https://docs.unity.com/en-us/engine/6000.6/manual/platform-specific/windows/playersettings) distinguish IL2CPP engine stripping from managed stripping. The candidate uses **standard Minimal managed stripping**, keeps both startup methods and passes them through the build and archive checks. It has no custom linker switch. In B04 the menus were readable, but the older save notification still showed an empty box on Wine. [ForestHud](../../../Assets/ForestPrototype/ForestHud.cs) now also applies the existing fallback to the default IMGUI skin only in a Windows Player with a missing default font. Save files and the save controller are unchanged. B05 was the candidate at the time. B06 has since replaced it.

### Walk in the delivered Windows executable

I extracted the ZIP into a new directory and launched its unmodified CCF.exe on an isolated Wine 9.0 desktop. The Windows Player used Direct3D 11 through Wine’s Vulkan renderer on the GTX 980M. The [title](checks/windows/title.png) showed the correct build and no old save. After the introduction I walked to P1710, aimed at the trunk and marked it for harvest. [F5 displayed the save message](checks/windows/save.png). I cleared X and used C to make it a crop tree. F9 showed the load message and restored the orange harvest disc. The isolated v24 file held exactly one harvest mark, 1,344 trees and zero crop marks.

[F10 opened the stamped menu](checks/windows/f10.png). A held W left the view in place. A second F10 resumed play and lateral movement worked. I chose Quit and confirmed with the keyboard. The game logged normal shutdown and exited with code 0. [The check after exit](checks/windows-walk.txt) found every extracted file still matched the manifest, with no exception, missing method, font error, shader compilation failure or crash marker.

I relaunched the same executable through Wine’s OpenGL renderer on the CPU. [Continue loaded the saved forest](checks/windows/opengl-continue.png) with P1710 still marked. The [second launch](checks/windows-continue.txt) ended with exit code 0 and the save retained its exact SHA-256. The woodland looked considerably brighter than in the [Wine Vulkan view](checks/windows/vulkan-forest.png). The Windows images include the private desktop border and real HUD. The Vulkan image shows a fresh forest. The OpenGL image shows the saved mark after reload. The eight matched comparisons above use the original Unity camera captures.

**Native Windows checks remain.** I kept lighting calibrated to the Unity and Linux Player captures. Wine’s Vulkan output looked too dark and the OpenGL path rendered very slowly. Wine also reported unavailable dedicated video, pointer and swap-chain interfaces. Injected mouse clicks were unreliable, so the Windows check used the keyboard. Unity reported minimal ICU text segmentation and stripped depth-of-field and Panini shaders, neither used by the woodland camera. Check native mouse look and buttons, shade, the first canopy sweep, frame pacing, save/load text and F10 on the Windows laptop. Neither Wine session provides a Windows FPS estimate.
