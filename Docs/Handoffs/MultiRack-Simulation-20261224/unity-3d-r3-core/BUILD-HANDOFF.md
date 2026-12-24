# Unity 3D Round 3: crown rings, clickable competitors, the full half, readable messages, Woodland Map tablet

Base: `5ad54f2b0ee4b6bca8e065a76cd1f3366a353893`. Branch: `feat/unity-3d-playtest-r3-core-tablet-20261224`. Local only: not pushed, not merged, no pull request, no Windows package.

**Final code commit (tested): `edcab5807478336d6bf2c3d226094198ae03c4b0`** (Repair 2, below). The commit after it only changes this folder. Repair 1 was `794db42e69be6c7a9f377ba70901d86fb83780c5`. The first build, which the review read, was `7ded0e089a2c30dae0228ed865fa7dc20ae6f6d2`; sections 1 to 6 and the later sections describe that build, corrected where Repair 1 changed it.

Builder: Claude Opus 5.6 (high). Unity stays a display and marking client: candidates, ranked competitors, progress and approval all come from the engine through bridge contract 2. No scene, prefab, package, project setting or `Tools/` file changed.

## Repair 2 (2026-12-24)

The second review found one more fault: going back to the Woodland Map and returning to the same second-half step made the walk forget why a cleared tree was no use. The opening snapshot ranks only current Crop Trees, so Tree 42 was suggested again (12 became 13, the amber ring came back). Reproduced on the reviewed player (L06) before the fix, and by a test that fails when the new recall is switched off.

**Fix.** The ranked competitor lists the engine has sent during a second-half walk are kept in one more small PlayerPrefs record (`CCF.RackWalk.RankedLists`, `RackRankMemory` in `RackHalf.cs`) and given back to the next walk of the same step. The lists are the engine's own IDs in its own order; Unity ranks nothing. Whether a competitor can be marked is always read from the current marks, so a freed competitor brings its tree back at once. The count, guide, floor rings and tablet still read the one shared list, `RackHalf.Suggested`. The saved starting marks (`CCF.RackWalk.HalfStart`) are unchanged.

**What makes a remembered list stale.** A record is used only if all of these are exactly as when it was written; otherwise it is forgotten:

- the woodland session (`fence.sessionId`): a new, loaded or restarted woodland gets a new one;
- the rack (`rack.areaId`) and so its half, and the step (`objective.id`);
- the engine's whole `fence.source` token: woodland content, year, annual revision, work revision and model versions.

`planStateRevision` is left out on purpose. The engine ranks by the living trees' places and girths only (`PlayerCompetitionDiagnostics.Measure`), and marks do not enter into it. I checked every place in the 2D engine (`fdc07a39`) that changes a woodland: living trees change only in the annual step and in executed work, which move `annualRevision` and `workRevision`, or with a new session. If the token changes during an open walk, the lists seen before are dropped as well. **If a later engine version ranks by marks, `planStateRevision` must be added to `RackSession.RankIdentity`.**

A list the engine sends on the current walk always replaces a remembered one. A missing, malformed or older record is ignored; so is any single list that is not plain text IDs, repeats a tree or names one that is not standing. The worst case is that a tree is suggested once more.

**Checks on `edcab5807`**

- Whole EditMode suite: **271 of 271 passed**, none skipped (255 + 16 new). 0 compiler errors, no new warning.
- Mutants: 8 new ones, all caught by a named test and reverted: no recall, no source token, `planStateRevision` included, identity not checked, old list beating a new one, lists kept when the stand changes, odd lists accepted, record wiped by a walk that learned nothing. The 34 earlier ones were run again on this code: 34 caught.
- Real walks on player L07, built from this commit, against the real 2D host, two launches each with the same saved preferences, exit 0, both walks returned, 0 exceptions:

| Between the walks | Size | First walk, after clearing Tree 42 | Return |
|---|---|---|---|
| nothing (run twice) | 1280x720 | 0 of 12, no amber ring on Tree 42 | 0 of 12, no amber ring. The engine still suggests the tree |
| nothing | 1920x1080 | 0 of 12, no amber ring | 0 of 12, no amber ring |
| Tree 45 freed on the Woodland Map (run twice) | 1280x720 | 0 of 12, no amber ring | 0 of 13, the amber ring is back |
| Tree 45 freed in the first walk, before leaving | 1280x720 | 0 of 12, no amber ring | 0 of 13, the amber ring is back |

- One full second half at 1280x720 on the same player: 6 Crop Trees, 6 competitors, 1 Habitat Tree, tablet check, return. The Woodland Map's own check passed; exit 0, 0 exceptions.
- Screenshot: `g-repair-2-return.jpg`. Top: the unchanged return, floor and tablet, with 12 suggested. Bottom: the return after freeing Tree 45, with 13, the ring on the floor and one more on the tablet. The tablet was zoomed out to the whole rack in the second run of the first and third row; at its opening zoom Tree 42 is below the frame.
- Not covered by a unit test: the two lines in `RackStand` that recall and keep the lists; the real walks cover them. Not repeated: 1920x1080 for the two "freed" cases, frame times, look-only walk.
- The opening one-tree walk does not use the memory. It is limited to the second-half step, as the review finding is.

## Repair 1 (2026-12-24)

The independent review (`REVIEW.md` on the review branch, commit `ce46260ff`) read `b459d893f` and asked for three fixes and two small notes. Each finding was first reproduced in the reviewed player (L05) with the reviewer's own sequence and by a test that failed on the reviewed code.

| Finding | Seen before | Cause and fix | Seen after, player L06 |
|---|---|---|---|
| 1. A late candidate refresh erased the Undo history | The first `U` went out during the clear on the old fence: 409, history gone, Habitat mark not restored | The refresh ran inside the mark queue, so an old one ended the newer mark's turn. Sending marks and refreshing the candidates are now two separate jobs (`RackSession`). Only the first touches the mark on its way, the fence and the history | First `U`: nothing sent. Next `U`: Habitat mark back on the server. 3 proposals, no 409 |
| 2. A hint replaced a confirmation at once | "Already marked Habitat." 0.23 s after the mark, and still there after looking away | Hints outranked confirmations. Now only a refusal interrupts (`RackNotices`), and each hint carries the condition that makes it true (`RackStand`) | "Habitat recorded in the draft." for its reading time, then the hint, then nothing. After looking away: no hint |
| 3. The guide sent the player back to a Crop Candidate whose competitors cannot be marked | Checklist 12, but the amber ring round Tree 42 came back | The checklist and tablet left such trees out and the floor rings did not. All now use one list, `RackHalf.Suggested`. The minimap draws no suggestions, before or now | Checklist 12 and no ring, while the engine still suggests the tree. Competitor 45 cleared: 13 and the ring is back |

**The same hazard elsewhere in that flow.** Each case has a test with replies held back and released in the wrong order:

- Undo during a refresh, then a new Crop Tree while the undo travels: one change at a time, and only the new Crop Tree switches to the Fell can.
- A refused mark during a refresh: history kept.
- A refresh older than a stale-fence catch-up: ignored, then asked again once.
- Closing: waits for the change on its way and for the refresh, then releases the rack.
- **One more fault found and fixed:** a refresh that failed while the walk was ending wiped the reason ("The Work Plan is approved…"), so the player saw none. A refresh now never touches that message.

**Notes.** The competitor card's "left-click a listed trunk" line shows only while a listed tree can be marked. The crown-radius fallback is described correctly in section 2 and in `RackRings.cs`.

**Checks on `794db42e6`** (Repair 1)

- Whole EditMode suite: **255 of 255 passed**, none skipped (243 + 12 new). 0 compiler errors, no new warning.
- Tests that changed meaning: `RackNoticeTests` no longer expects a hint to interrupt a confirmation. `RackRingTests` passes the suggested list to the ring plan instead of a flag on each tree.
- Mutants: 34 deliberate breaks, all caught by a named test and reverted: the 21 below, run again against the new code, and 13 new ones for the repair's rules. No unit test plants a whole rack, so the line in `RackStand` that hands the shared list to the rings is covered by the real walk, not by a mutant.
- Real walks on player L06, built from this commit, each at 1280x720 **and** 1920x1080, all with exit 0, the walk returned and 0 exceptions:
  - the reviewer's three sequences, with a relay holding back the old refresh and the slow clear;
  - the whole second half: 6 Crop Trees, 6 competitors, 1 Habitat Tree, tablet check, return. The Woodland Map's own check passed. Preference on at 1280x720, off at 1920x1080;
  - tablet map, candidate rings, click a Crop Tree, mark a competitor.
- Screenshots: `e-repair-no-ring-after-clearing-1280x720.jpg` and `f-repair-messages-in-order.jpg` (top: second click on the same tree; bottom: the same, then looking away). The earlier screenshots still show what the player shows and were kept.
- Not repeated: frame times, the look-only walk and the returning walk (first build only). The card with no tree left to mark is covered by a test, not a real walk.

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

- Radius = the tree's own crown radius from the bridge payload. A standing dead tree, which the bridge sends with 0, and a crown narrower than its trunk get the old size (`0.32 m + dbh/200`) instead. No other gap reaches the rings: a snapshot with a missing, malformed or non-finite radius, a negative one, or 0 on a living tree is refused as a whole when the rack is planted (`RackStand.Plant`), and the walk does not open.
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
- A candidate marked as something else, dead, in the buffer or without a competitor to mark is not asked for. The checklist, the floor rings and the tablet map are all given the same list (`RackHalf.Suggested`).

### 5. Readable messages (`RackNotices`)

- Reading time is 1.2 s + 0.055 s a character, between 2.5 and 8 s; the message then stays 2 s more unless another is waiting.
- Only a refusal or error interrupts a message that is still being read. Confirmations and hints wait for it.
- One message waits its turn. A newer one replaces it, but a hint never replaces a waiting confirmation. A confirmation is dropped after 6 s, a hint after 3 s, or as soon as it stops being true (the player aims elsewhere, changes can, or the mark changes).
- "Checking…" shows only if the reply takes longer than 0.6 s, so quick marks do not flash it. The clock is passed in, so tests control it.

### 6. `walk.preferences.autoSwitchToFellAfterCropMark`

Only a real `false` turns it off. Missing, null or malformed values mean on. A confirmed new Crop Tree puts the Fell can in the hand, only if the Crop can is still held. Refusals, undo, clearing and other marks never switch.

## Tests (first build; Repair 1's are above)

| Run | Commit | Result |
|---|---|---|
| Whole EditMode suite, untouched base | `5ad54f2b0` | 205 of 205 passed, none skipped. No base failure |
| Whole EditMode suite, first build | `7ded0e089` | **243 of 243 passed**, none skipped (205 + 38 new) |

0 compiler errors. No new compiler warning against base (the project's existing CS0618 warnings are in files this pass does not touch).

New: `RackCompetitorTests`, `RackNoticeTests`, and additions to `RackRingTests`, `RackSessionTests` and `RackHalfTests`.

**One existing test changed its meaning:** `RackRingTests.ARivalStepRingsAllFiveRankedCompetitors` used to pin the five/three suggestion caps that the brief removes. It now checks that all five ranked competitors are ringed. Test helpers gained candidate, unmarkable and known-rival inputs; no other existing assertion changed.

## Mutants (first build)

21 deliberate breaks, each reverted afterwards; **all 21 make a named new test fail**. They cover the preference (ignored, malformed value, undo, any mark), the old four-tree cap, "finished" too early, the half's candidates, the fixed ring size, the eight-ring limit, rings in the other half, the click rule, the waiting and empty lists, ranks replaced by list order, candidates not re-read after a mark, and the message rules (overwriting, dwell, urgency, stale messages).

The first run missed one: a tree changing from another mark to Crop Tree could have been inspected before the change was confirmed without any test noticing. The code was right; the test now covers it (`7ded0e089`). Three of the four mutant groups ran on `98cee95f2`, which differs from the final commit only by that one test line; the group with the missed mutant ran again on the final commit.

## Real walks (first build)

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

1. Open the project in Unity 6000.6.0f1 with the starter art pack installed. Window > General > Test Runner > EditMode > Run All. Expect 271 passed.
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
