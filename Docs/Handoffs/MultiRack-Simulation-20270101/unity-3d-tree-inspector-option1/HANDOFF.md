# Walk Tree Inspector · Option 1

Branch `feat/unity-3d-tree-inspector-option1-20270101` starts at `d7f817e8199acbc26d2c869c7eefb59caadf557e`. Tests landed in `8e3562a714ca7749e8fce987906a2b182fb69b61`. Code and player use `4cb88cd4df315262f668b41d7ed584b3c80ebce7`. This handoff is a separate documentation commit. Independent review, integration and owner acceptance remain open.

## Display change

Used the owner's Option 1 at `e35ba69861fccb79a05b0e0408fd8fa4dddbdaba`. Paths below start at `Assets/ForestPrototype/`.

- `Bridge/RackWalkHud.cs` places Trunk form, Crown and Traits below DBH, Height and Crown radius. An unassessed tree or standing dead tree gets one full-width Assessment tile. The walk card still omits competitors. It uses the existing record and keeps the original defect for the portrait, tablet and simulation.
- `Bridge/Resources/WalkOverlays.uss` shares column widths, gutters, backgrounds and borders across both rows. It reserves more of the tile interior for text, with the reference's 16.5-unit Figtree SemiBold values. Explicit vertical spacing on the profile keeps a wrapped planted-tree ID clear of the tool.
- `Editor/RackFirstWalkTests.cs` and `Tests/PlayMode/RackWalkPlayTests.cs` check the displayed facts, tile layout and measured fit. No scene, prefab, package, settings, stand, tutorial wording or server changes.

## Trait inputs

Read both `origin/integration/2d-sim` at `05782288badb815151601a60fa2811726df1666e` and `origin/playtest/2d-morning-20270101` at `722b4b6d8bcf630f8aa4c5ca51ba3594d81ba505`. Under the simulator's `src/`, `Core/MultiArea/Marteloscope.cs` defines five single values, validates authored overrides and returns one note. `Ui/MultiApi.UnityBridge.Live.cs` forwards it as `form.defectNote`. No paired separator was found on either branch. The tracked derived fixture has the same Git blob on both branches and in the test server, with zero defectNote fields. The engine supplies the values at runtime. The isolated Scenario 1 replica Rack 1 snapshot with its buffer had 185 Straight bole, 47 Minor sweep, 8 Coarse branching and 6 Forked stem records. None was paired.

The inspector uses the existing `RackStand.PlainForm` wording. Straight bole appears as Clean, Forked stem as Forked trunk, and Minor sweep, Trunk cavity and Coarse branching stay intact. The Unity fixture joins “Coarse branching and forked stem” with “ and ”. The inspector recognises this pair after normalising stem to trunk and displays “Coarse branching” above “Forked trunk”. It does not split arbitrary prose. A missing note on an otherwise assessed tree shows a dash.

## Verification

Evidence is under `~/ccf-scratch/tree-inspector-option1-20270101-evidence/`. The method scripts use a private configuration, copied settings and fixture data, private KWin displays and the shared Unity lock. Unity 6000.6.0f1 on Linux with Vulkan.

- On the tests-only commit, all nine targeted EditMode cases and the inspector PlayMode case failed against the loose line. See `logs/red/`. The old card had five separate labels where the test expects three tiles.
- Compile completed with zero errors and 549 warning occurrences including repeats. Recompiling the three assemblies independently gave 272 normalized warning lines on each revision. `logs/base.norm` and `logs/final.norm` match byte for byte.
- The initial base run with fresh preferences passed 376/379. Three RackStandTests expected a quiet floor with automatic competitor display enabled by default. These were ANewCropTreeReplacesThePreviousComparison, ClearingTheNewCropTreeGoesBackAndMarkingItAgainReturns and ItsRanksMayArriveLate. With the previous job's private preference `CCF.RackWalk.AutoCompetitors=0`, all 101 base RackStand, RackRing and RackTerrain tests passed. That rerun mounted all four changed files from the base. See `logs/base/` and `logs/base-off/`. The product preference is unchanged.

- With automatic competitor display off, the final targeted EditMode run passed 466/466 with no skips. Counts were 134 RackFirstWalk, 61 RackTerrain, 57 RackTabletFit, 47 RackHud, 47 RackTabletLook, 29 RackHalf, 28 RackTablet, 22 RackStand, 19 RackGuidePanel, 18 RackRing and 4 RackCompetitor. All 20 PlayMode cases passed with no skips, 17 RackWalk and 3 RackBranches. No earlier test names were lost. See `logs/matrix.txt` and `logs/final/`.

### Measured layout

The PlayMode test uses the real themed panel at both scales. Each cell below gives natural text width and available label content width in 1600 × 900 panel units. The label must also stay inside its tile. The two rows line up to within one unit.

| Scale | Co-dominant | Subdominant | Coarse branching | Two-line traits height | Wrapped-name card bottom |
| --- | --- | --- | --- | --- | --- |
| 0.8 | 100 / 106.25 | 101.25 / 106.25 | 132.5 / 143.75 | 40 / 40 | 309 px |
| 1.2 | 100 / 106.67 | 100.83 / 106.67 | 132.5 / 145 | 40 / 40 | 465 px |

The 720p test limits the card bottom to y = 312, based on the reference can at y = 372. The paired test uses the long two-line “Rack 12 · Tree P12345” heading. It is the wrapped heading that makes this card taller. The two trait lines fit in the same tile height.

## Linux player and live measurements

The repository builder exported `CCF-S1-20270101-L01-4cb88cd` from the clean code commit. The executable is `~/ccf-builds/Unified3D-20270101/CCF-Linux-x64/CCF.x86_64`. It links through to the single Linux x64 package. The builder checked 187 files. The B07 pack's overall checksum differed as before. All six required files matched. Manifest SHA-256 is `eda151f2b19ded3097c0a77cc83602862ceecddce0d7e763c7fddb9031587b2f`. Sorted package file digests matched before and after the launches. Unity's incidental material writes were compared with the earlier job's known diff and restored. A concurrent Git index lock interrupted the base rerun's cleanup. The material diff was rechecked and restored before the clean gates and export.

Each run used a new local Stand Map session with the previous job's server binary, fixture copies and the real Unity bridge. No shared save or service was used. Invoked the player at the exact window size on nested displays, with X11 and a fresh configuration. These cases used the normal input controls.

- **Clean.** In a generated woodland with seed 20309 the session marked Tree 65 as a Crop Tree through the bridge. The guided first walk opened the inspector with E. Tree 65 is a Sitka spruce with Class A, Dominant and Straight bole, comparable to reference Tree 99. The guided walk places the can farther down and inward.
- **Subdominant.** In the Scenario 1 replica, Tree 68 naturally has Minor sweep and Subdominant. Clicked its trunk empty-handed on the free walk. E would open the Field Tablet in this mode.
- **Paired note.** On a free walk with seed 20339, Tree 81 naturally has CoDominant. A scratch loopback relay changed only this tree's `form.defectNote` in the rack snapshot from “Straight bole” to “Coarse branching and forked stem”. Class A and the original crown were left alone. This is a display stress case. It does not represent a generated forestry pairing. See `injection.txt`, original `trees.json`, `logs/check-bridge.log` and `method/play/paired.py`.

Captured a still with the can stowed, pressed X and captured the fully raised orange can. Coordinates are zero-based from the top. Bottom is the first row after the inspector border. Can top includes faint antialiased edge pixels. Comparing the same view stowed and raised, the red-minus-green increase must reach 12 levels at the nozzle in two consecutive rows. The first of those rows counts. The first solid orange row may be one or two pixels lower. See `method/clearance.py` and `logs/clearance.txt`.

| Size | Tree | Bottom | Can top | Clear pixels | Raised still |
| --- | --- | ---: | ---: | ---: | --- |
| 1280 × 720 | 65 · Clean, guided | 297 | 394 | 97 | `direct720-1/inspector.png` |
| 1280 × 720 | 68 · Minor sweep | 297 | 370 | 73 | `direct720-2/inspector.png` |
| 1280 × 720 | 81 · Injected pair | 298 | 370 | 72 | `hud720-2/inspector.png` |
| 1920 × 1080 | 65 · Clean, guided | 447 | 592 | 145 | `proof1080-1/compositor.png` |
| 1920 × 1080 | 68 · Minor sweep | 447 | 555 | 108 | `proof1080-3/compositor.png` |
| 1920 × 1080 | 81 · Injected pair | 447 | 556 | 109 | `proof1080-2/compositor.png` |

### Proof and limits

- `01-side-by-side-option1-vs-unity-1080p.png` and `02-side-by-side-option1-vs-unity-720p.png` pair the supplied Chromium Option 1 Tree 99 still on the left with guided Tree 65 on the right. The measured values and surrounding HUD belong to the respective trees and builds. The second row follows the same tile geometry. Unity renders slightly heavier type and rounds some boundaries differently.
- `03-long-words-and-split-traits-720p.png` pairs the two free walks, Tree 68 left and Tree 81 right. Captions above the stills identify the injected note. The long crowns are single-line, the two traits occupy separate lines and all text is visible. All six halves were compared as unscaled RGB against their individual captures, with zero differing pixels. See `logs/proofs.txt`.
- Each measurement folder contains `Player.log`, `stowed.png` and the selected raised still. The 720p Clean and Minor sweep captures came from the player window. The 720p paired and all 1080p captures came from the compositor. Either capture path could repeat an earlier frame. Use the exact filenames in the table. Reviewed the stills and checked the selected tree and equipped can in the logs.
- All six selected launches exited normally. Zero exceptions across all 19 Player logs, including setup runs. Discarded tablet views, stale captures, a focus loss and a readiness timeout. Two additional attempts (`direct720-3` and `direct1080-1`) were terminated during startup and their logs are incomplete. They are excluded from the measurements.
- Final raw gate logs are in `logs/final/compile-20f12b2c9e355bae/`, `logs/final/editmode-e334c29a36927380/` and `logs/final/playmode-4a79b37ef2d6b268/`. See `Editor.log` and each test run's `results.xml`. Build results are in `logs/build1.out`.
- Missing assessments and standing dead were checked in EditMode. The long planted ID was checked in PlayMode. These three cases were not captured in the player. The live pair has a one-line heading. No other aspect ratios, physical desktop, launcher flow, persistence, performance or full EditMode qualification was attempted.
