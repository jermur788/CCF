# L129 Scenario 1 tablet, ring and portraits

**B-1 repaired and ready for independent review.** Local branch `feat/unity-3d-s1-tablet-ring-portraits-20261229`, starting at `41b74e5a141f4decbdb23aa7805a4c3bd04e6ce0`. Tested code `1b8f9c73179cdf678ae6eb566229a0738244b08f`. Only `RackHudState.cs` and `RackFirstWalkTests.cs` changed in the repair. No push or integration.

## Why Crop was skipped

On the private KWin/Xwayland display with the launcher’s X11 settings, I reproduced Habitat → Crop → Fell twice in three L128 attempts with the reviewer's 20-unit swipe over 0.2 s. The old wheel treated every frame containing exactly one unit as a new mouse notch. On L129 the same swipe produced only Habitat → Crop. Six of eight replacement wheel cases failed against the original struct in a standalone NUnit check. All eight passed against the repair and in Unity.

I recorded X11 button press timestamps on the private display. Two 20-unit swipes over 0.2 s produced whole ticks 92 and 101 ms apart. At ±60 units over 0.3 s the gaps were 50–52 ms, and at ±40 units over 0.6 s they were 151–154 ms. Separate injected mouse notches requested 350, 400, 500 and 550 ms apart arrived within 1 ms of those intervals. The old review walk's 95th percentile frame took 164 ms.

- A full unit moves one can. Extra units are discarded. Every nonzero sample extends the quiet period, including an exact ±1. The 350 ms gap covers two frames at 6 fps, including a blank frame between ticks. `RackStand` already passes unscaled time and resets the wheel on tablet use, focus loss and suspension. A new walk creates a new stand.
- The fastest same-direction rate is one notch per 350 ms **as sampled**, about 2.86 per second. At steady 6 fps that takes three frames, about two per second. Faster ticks can merge. A full unit in the opposite direction corrects immediately once. An old tail cannot undo that correction during the hold.
- After 1.6 s from a step, fresh continued input can earn another step. This keeps the 1.5 s fractional swipe test within one step and allows sustained scrolling. No suppressed motion is queued. X11 does not identify the device here. An unusually long tail can look like a hold and a gap of 350 ms can start a new gesture.

## L129 verification

Evidence root `~/ccf-scratch/3d-s1-fixes-20261229-repair/`. Timing samples are in `logs/slow.txt`, reproduction in `logs/before.txt`, and isolated checks in `logs/red.txt` and `logs/green.txt`.

- Unity 6000.6.0f1 passed `logs/edit.xml` 276/276 and `logs/play.xml` 5/5, zero skips. Same filters as L128, replacing one test with eight. The tests cover 10, 30 and 167 ms samples, whole and combined steps, fractions, inertia, separate notches, reversal and sustained input. The first compiler invocation used a stale response file referencing L128's temporary builder. After Unity refreshed it, all three assemblies compiled with 0 errors and the same 272 normalized warning lines as L128 and L127.
- Linux x64 player `~/ccf-builds/S1Fixes-20261229/CCF-S1-20261229-L129-1b8f9c7-Linux-x64/CCF.x86_64`. Build 0 errors and 209 warnings, unchanged. Required art files matched despite the existing whole-pack checksum warning. Privacy and dependency checks passed. All 187 package entries matched before and after the walk. Manifest SHA-256 `e79475c90d774562e3a90c6e3cc8ed66e9c9f32c5a450e1be1df8c13898b17e5`. L128 moved to `~/ccf-scratch/3d-s1-fixes-20261229/superseded-L128/`.
- One private Scenario 1 replica walk used compositor axis input and X11 button events. Each of nine swipes moved one can, including fast and slow swipes in both directions from both Habitat and Fell. Single notches and pairs 550 ms apart worked both ways. A slowing eight-tick tail stopped at Crop. Down, up and a trailing down 220 ms apart gave Habitat → Crop → Habitat. Thirteen ticks 180 ms apart gave one step and one held repeat. See `play/runs/walk/traces.jsonl` for the per-action can changes and frame times. Swipes ran at about 7.6 fps.
- Right-drag changed the view from 45.67° to −17.21°. Left-click changed Tree Info from R1-68 to R1-99. At 1.488 m from unmarked R1-99 the gold collar and floor ring were visible. With Crop equipped and Tree Info raised, I left-clicked and right-clicked the trunk. Both host snapshots (`near-left.json`, `near-right.json`) matched the starting revision and all 246 tree records. After lowering, one click marked only R1-99. “Crop Lens is on” appeared and following it opened the rival list with the lens still on. The walk returned with R1-99 Crop, R1-93 pending removal and R1-122 Habitat. Exit 0, zero exceptions in `play/runs/walk/Player.log`. Player, host and display stopped.
- I opened all 14 new 1920 × 1080 PNGs in `~/ccf-scratch/3d-s1-fixes-proof-20261229/`. The map shows textured crowns and all three marks. The two unmarked portraits show the broad coarse tree and the narrow straight tree. The side-by-side joins the left halves of those frames. Replaced L128 images are in `superseded-L128/` under the proof folder. Other older images there are L128 references.

| L129 proof | PNG filenames |
|---|---|
| Map | `1-map-tab.png`, `1-map-fullscreen.png` |
| Ring | `2-root-ring-1.5m.png` |
| Look and inspect | `3-before.png`, `3-after-look.png`, `3-after-click.png` |
| Portraits | `4-R1-122.png`, `4-R1-119.png`, `4-side-by-side.png` |
| Wheel and guide | `5-scroll-before-swipe.png`, `5-scroll-after-swipe.png`, `5-lens-prompt.png`, `5-lens-on.png`, `5-marking-wording.png` |

Limits include software-generated input, one virtual display and one Linux GPU. Exact 6 fps, high frame rates and fractional deltas used tests. Focus and restart reset paths were inspected in code. No physical touchpad or mouse, other graphics backends, other scenarios or full sweeps were tested in this repair.

## L128 history before review

Base L127 `33a28cdc1f65ef9f8a24d58d74f41844631f8224`. Tested code `33b89fa80e5cb8a07e8386f376a235516baffa3c` on `feat/unity-3d-s1-tablet-ring-portraits-20261229`. Local commits only. The private 2D host used `c472525601fa5b7574502e3212bf3abab3916dc0` and a disposable Scenario 1 replica.

### L128 findings and checks

1. **Stand Map** — I could not reproduce flat tree dots on the L127 player. All 246 trees reported Sitka spruce. Both sizes showed foliage at entry and after marking, with and without Crop Lens and after zooming. Unknown species used drawn discs in code. A known species with a missing picture was skipped. Both now try textured variants. The dense green appearance came from drawing every shadow underneath the entire canopy and oversizing overlapping crowns. Compared with the overhead 2D Stand Map, L128 uses a tighter footprint, a bright tip, shaded edges and a shadow over shorter neighbours. Tab and B retained C, H, rings, the rack boundary and Crop Lens. At most 2,214 canopy vertices for this stand, split into four- and five-vertex meshes with three 256 × 256 spruce textures. No texture or vertex errors on Intel UHD 630 Vulkan.
2. **Root ring** — Removed the 4–5 m opacity fade and lifted the tree strip 4.5 cm over moss. The terrain-only strip and depth test are unchanged. Pins on unmarked trees retire on a confirmed target mark. At R1-99 the horizontal distance was 1.586 m from (6.934268, 30.47987) to (6.302, 31.934). The gold collar showed ahead and the floor ring showed around the base with the rear hidden by bark. Both cleared after marking. The larger blue Crop Lens ring remained.
3. **Look and inspect** — Raising the tablet disabled normal mouse look and the record listened specifically for E. A right press in the world now captures look and restores the cursor on release. Left-click inspects the nearest trunk under the pointer up to 40 m. The 4 m marking limit is unchanged. With E held open, the view turned from 45.67° to −17.21° without an initial jump. The pointer returned to (1100, 514). Clicking R1-99 at 12.49 m replaced R1-68 with zero proposals. Also exercised Tab, right-pan on glass, B, focus loss, lowering mid-drag and the first marking click after lowering.
4. **Tree Info** — No duplicate artwork or incorrect form was reproduced on L127. The initial unmarked records were Sitka ClassC / Coarse branching / CoDominant for R1-122 and ClassA / Straight bole / Subdominant for R1-119. All 48 PNGs compared closely with Chromium renders of the pinned SVGs (largest mean channel difference below 0.86 on a 255 scale). Kept the art, enlarged held non-Crop portraits from 120 × 150 to 168 × 210 panel units and added the missing recorded pruning fallback after Habitat, Crop and the four illustrated stem forms. E showed coarse versus woodland. After marking, R1-122 showed the Habitat detail and R1-119 still showed woodland.
5. **Guide and wheel** — Automatic lens selection previously happened after composing a fixed F prompt. The coach now reads the active lens, including on resume. After the first Crop mark, following “Crop Lens is on” opened the rival list without changing the lens. With the lens off, F restored it. The explanation says “Marking records your choice”. The old wheel applied every accumulated step. L128 limited fractional or oversized bursts after one step but exempted single notches. Review found that this also exempted whole touchpad ticks on X11. L129 supersedes that rule. The HUD explains scroll cycling. Live wheel up, up, down selected Crop, Habitat, Crop.

### L128 evidence

Unity 6000.6.0f1 compiled all three assemblies with zero errors and the same 272 normalized C# warning lines as L127. Under `~/ccf-scratch/3d-s1-fixes-20261229/logs/`, `edit.xml` passed 269/269 and `play.xml` passed 5/5, with no skips. EditMode covered the tablet, first walk, HUD, rings, hand, guide, competitors and executed-lift check. PlayMode ran RackWalkPlayTests. The Linux builder reported 0 errors and 209 warnings as on L127. Required art files matched despite the existing whole-pack checksum warning. Privacy and dependency checks passed. All 187 package entries matched the manifest after play.

- Player `~/ccf-scratch/3d-s1-fixes-20261229/superseded-L128/CCF-S1-20261229-L128-33b89fa-Linux-x64/CCF.x86_64`
- Executable SHA-256 `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59`
- Proof under `~/ccf-scratch/3d-s1-fixes-proof-20261229/` originally included 24 reviewed 1920 × 1080 PNGs grouped by item. The 2D comparison is from the private Stand Map. The side-by-side joins the left halves of two player frames.
- `~/ccf-scratch/3d-s1-fixes-20261229/play/runs/walk/Player.log` had zero exceptions. The player returned normally with only R1-99 Crop, R1-93 pending removal and R1-122 Habitat. Player, display and private host stopped.

Limits include one Linux GPU and virtual display. Touchpad inertia, resumed walks, missing species and pruning priority used targeted tests. No physical touchpad, deliberately corrupted player assets, other graphics backends, Scenario 2, hillside walks or full sweeps were tested.
