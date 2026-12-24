# Unity 3D Round 3: crown rings, clickable competitors, the full half, readable messages, Woodland Map tablet

Base: `5ad54f2b0ee4b6bca8e065a76cd1f3366a353893`. Branch: `feat/unity-3d-playtest-r3-core-tablet-20261224`. Local only: not pushed, not merged, no pull request, no Windows package.

**Final code commit (tested): `7ded0e089a2c30dae0228ed865fa7dc20ae6f6d2`.** The commit after it only adds this folder.

Builder: Claude Opus 5.6 (high). Unity stays a display and marking client: candidates, ranked competitors, progress and approval all come from the engine through bridge contract 2. No scene, prefab, package, project setting or `Tools/` file changed.

## What changed

### 1. Field Tablet map (`RackTablet`, `RackMapInk`)

The tablet map now uses the look of the 2.5D management view. The colours and sizes are copied, by name, into `RackMapInk.cs` from `integration/2d-sim` at `ed600e95`:

| On the tablet | Taken from (`src/Ui/multi/`) |
|---|---|
| Ground, dark grey-green crowns, crown edge, pale rack line and its 0–40 m tags on dark chips | `view25d/geometry.js` |
| Crop Tree: gold double halo and round "C" badge; Fell: thick amber dashed ring and golden crown; Habitat: thin green ring | `view25d/geometry.js`, `map-key.js` |
| Ring radii as multiples of the crown | `view25d/contract.js`, `geometry.js` |

Two deliberate differences: a Crop Candidate ring is drawn at 1.04 crowns, not 1.45, because the tablet shows a whole dense rack at once and the wider rings tangled; and Habitat and Fell trees keep a small centre chip with the paint symbol, so colour is never the only cue. The tablet has its own key row. The minimap is unchanged.

### 2. Crown-footprint ground rings (`RackRings`, `RackRingPlan`)

- Radius = the tree's own crown radius from the bridge payload. If it is missing, not finite or smaller than the trunk needs, the old size (`0.32 m + dbh/200`) is used.
- The eight-ring limit, the nearby filter and the five/three suggestion caps are gone. Every candidate for the current step in the active half is ringed, at any distance. The other half is not.
- Each kind has its own number of arcs or dots as well as its colour. With a competitor list open, the other rings drop to 52 %.
- Candidate bands are a little wider than the marks' bands (0.07 m core), so they still read from the far end.
- Ring pieces are at most 0.16 m long and each is laid on the relief. Meshes are rebuilt only when the plan changes.

### 3. Click a Crop Tree to see its ranked competitors (`RackCompetitors`)

**Rule: a left-click on a marked Crop Tree always opens (or closes) its competitor list, whatever can is held. It never sprays.** To change a Crop Tree, clear it with a right-click first. It works up to 25 m away, in either half, and on look-only walks. Esc closes the Tree Inspector, then this list, then pauses. The guide, the bottom hint and Controls all name the click.

The list shows the bridge's own rank and order, with a rank-coloured ring on the ground and the same number on each trunk. A number whose trunk is hidden behind another one fades and shrinks, so it is not read as the front trunk's. It says so when the ranks are still on their way, when there are none, and when a competitor is already marked, dead, felled or cannot be marked.

### 4. The full second half (`RackHalf`, `RackHudState`, `RackCoach`)

- The guide goes on after four, until no engine Crop Candidate that still has a competitor to mark is left in the active half.
- Full = the larger of the walk's own minimum and (new Crop Trees in the half + candidates the engine still suggests). No Unity forestry rule is involved.
- **The total can fall while you work.** The engine re-reads its candidates after each mark and drops those too near a new Crop Tree. In the starter woodland the second half goes 13, 11, 7, 5, 3, 1, 0 candidates over six Crop Trees. The guide says the count can change.
- When the minimum is met the panel says the map check passed and that you can finish the half or return now. It says finished only when nothing is left, and never while the Woodland Map would refuse.
- A candidate marked as something else, dead, in the buffer or without a competitor to mark is not asked for.

### 5. Readable messages (`RackNotices`)

- Reading time is 1.2 s + 0.055 s a character, between 2.5 and 8 s; the message then stays 2 s more unless another is waiting.
- One message waits its turn; a newer one replaces the waiting one; it is dropped if it is over 6 s old. A refusal or error interrupts at once.
- "Checking…" shows only if the reply takes longer than 0.6 s, so quick marks do not flash it. The clock is passed in, so tests control it.

### 6. `walk.preferences.autoSwitchToFellAfterCropMark`

Only a real `false` turns it off. Missing, null or malformed values mean on. A confirmed new Crop Tree puts the Fell can in the hand, only if the Crop can is still held. Refusals, undo, clearing and other marks never switch.

## Tests

| Run | Commit | Result |
|---|---|---|
| Whole EditMode suite, untouched base | `5ad54f2b0` | 205 of 205 passed, none skipped. No base failure |
| Whole EditMode suite, final code | `7ded0e089` | **243 of 243 passed**, none skipped (205 + 38 new) |

0 compiler errors. No new compiler warning against base (the project's existing CS0618 warnings are in files this pass does not touch).

New: `RackCompetitorTests`, `RackNoticeTests`, and additions to `RackRingTests`, `RackSessionTests` and `RackHalfTests`.

**One existing test changed its meaning:** `RackRingTests.ARivalStepRingsAllFiveRankedCompetitors` used to pin the five/three suggestion caps that the brief removes. It now checks that all five ranked competitors are ringed. Test helpers gained candidate, unmarkable and known-rival inputs; no other existing assertion changed.

## Mutants

21 deliberate breaks, each reverted afterwards; **all 21 make a named new test fail**. They cover the preference (ignored, malformed value, undo, any mark), the old four-tree cap, "finished" too early, the half's candidates, the fixed ring size, the eight-ring limit, rings in the other half, the click rule, the waiting and empty lists, ranks replaced by list order, candidates not re-read after a mark, and the message rules (overwriting, dwell, urgency, stale messages).

The first run missed one: a tree changing from another mark to Crop Tree could have been inspected before the change was confirmed without any test noticing. The code was right; the test now covers it (`7ded0e089`). Three of the four mutant groups ran on `98cee95f2`, which differs from the final commit only by that one test line; the group with the missed mutant ran again on the final commit.

## Real walks

Linux player L05, built from `7ded0e089`, driven with real keys and mouse on a private display against the real 2D host (`integration/2d-sim` `fdc07a39`), Scenario 1 starter woodland. Every run below ended with exit 0, the walk returned and 0 exceptions.

| Walk | 1280x720 | 1920x1080 |
|---|---|---|
| Tablet map, candidate rings, click a Crop Tree, message | passed | passed |
| Mark the whole second half: 6 Crop Trees, 6 competitors, 1 Habitat Tree, tablet check, return | passed, preference **on**: X was never pressed | passed, preference **off**: the blue can stayed |
| Woodland Map's own check (its unchanged `checks.js`) after each pair | no at 1 to 3, yes at 4, 5 and 6 | same |
| Look-only walk: list opens, closes by click and Esc, no mark changes | passed | not run |
| Second walk for the same step remembers the half (1 of 12) | passed | not run |

Screenshots of the four subjects at both sizes are in `screenshots/`.

## Frame time

1280x720, NVIDIA GeForce GTX 980M, Vulkan. Same woodland, marks and views; base and final player run in turn. Median ms (95th percentile):

| View | Base, two runs | Final, two runs |
|---|---|---|
| Down the half, candidate rings | 34.5 (36.4), 34.6 (36.6) | 34.3 (35.8), 34.5 (36.5) |
| Along the ground | 33.2 (36.0), 33.2 (36.4) | 33.1 (37.2), 33.1 (35.9) |
| Looking up the rack | 37.5 (40.5), 37.4 (39.5) | 37.4 (39.3), 38.0 (40.4) |

No regression beyond run-to-run noise. One run of the previous build (L04, same runtime code) was about 1 ms slower in every view, the widest spread seen. The 1920x1080 frame time was not compared.

## How to test in Unity

1. Open the project in Unity 6000.6.0f1 with the starter art pack installed. Window > General > Test Runner > EditMode > Run All. Expect 243 passed.
2. Start a Scenario 1 walk from the Woodland Map with the second-half task. Raise the tablet (`T`), click a tree inside the dashed outline and lower it. The Crop step then shows amber dashed rings the size of the crowns, right down the half.
3. Mark a Crop Tree (`C`, left-click). The message stays readable and the orange can comes up. Turn "Auto-switch to Fell after marking a Crop Tree" off in the Woodland Map's Settings & Controls and start the walk again: the blue can stays.
4. Left-click the Crop Tree. Its ranked competitors are listed and ringed 1 to 5. Click again or press Esc to close.
5. Mark one competitor and go on. After four pairs the guide says the map check passed and keeps going to the end of the half. Esc, then Return to Woodland Map, works from then on.
6. Press `T` for the tablet and compare the map with the 2.5D view.

## Not tested, and notes

- **Known native Unity crash, not caused here.** One launch of an earlier player of this branch (L03) died on the loading screen inside Unity's own `GPUResidentDrawer` (signal 11), before the walk opened. The previous lane recorded the same crash, on its base as well (`Docs/Handoffs/Unity-3D-20261223/playtest-tutorial-tablet-halos/IMPLEMENTATION.md`). Ten launches in a row of that same L03 player and ten of the base player then all opened. It is rare, unresolved and worth its own task.
- The first Crop Tree mark after a cold start can hitch once (356 ms on the base, 496 ms here, both on a first run from a hard disk; about 50 ms once warm).
- The refused-mark, dead, felled, waiting, empty and fewer-than-five competitor cases are covered by tests, not by a real walk: the starter woodland does not produce them.
- Not tested: Windows, a controller, other scenarios or species mixes, and walks with a target other than four in a real walk (tests cover it).
- Unity rewrote `.vscode/settings.json` and some settings during runs. They were restored and are not in any commit.
- For the owner to judge: floor rings keep the paint colours (blue Crop Tree) while the tablet uses the Woodland Map's gold, each with its own key.
