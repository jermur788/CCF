# Task 3 · Independent review · Stand Map pins and the Stage 3 bright patch

Reviewed commit `93c1ca21118e548f8d69d3fa3863a2b3de8db7fb` (player code `9373b7b8310df620b36526d789acaa7c4ae459ca`) against base `1452753195d00c51448b6bbd055bc2fb4ec959ba`. The reviewer did not write this work.

**Outcome: all three owner requirements work. No blockers, seven notes.** Two notes are worth fixing soon: the pin lags the view by one frame while turning, and a number too large to read inside the pin stops the walk. The real server never sends such a number.

Evidence paths start at `~/ccf-scratch/overnight-3d-20261231-evidence/task3-review/`. Pictures are in `shots/`.

## Requirements

| Requirement | Result | Evidence |
|---|---|---|
| 1. Optional pin (X/Z and label) in the walk handoff, older and unpinned payloads unchanged | VERIFIED | `page1080-entry.jpg` (dropped on the real Stand Map page), `hill720-reentry-cleared.jpg` (cleared on re-entry). Against the older server, the new and earlier players gave the same target, same view and same checks: `plainnew-entry.jpg`, `oldplain-entry.jpg` |
| 2. Pin on the compass and a clear marker at that exact spot | VERIFIED, see N1 | `page1080-wplook.jpg`, `page1080-reentry-bearing.jpg` (other rack), `seamB-feet.jpg` (at the feet), `hill720-look.jpg` (slope) |
| 3. Unpinned Stage 3 target avoids the outer edge and uses an interior thinned gap near stumps | VERIFIED | `oldtut2-entry.jpg` (before, 1.25 m from the edge) and `tut2-entry.jpg` (new, 16.25 m). Table below |
| Compile, EditMode and PlayMode coverage | VERIFIED | The builder's full run was not repeated. The 42 tests in the affected EditMode class pass on restored code. All seven deliberate breaks were caught |
| Live pictures at 1920x1080 and 1280x720, no Player.log exceptions | VERIFIED | All walks with valid pin data or none had zero exceptions. The only three logs with one are the deliberate bad-number runs in N2 |
| Limits | VERIFIED | Only `Assets/**` and the allowed handoff folder changed. No simulation, light, save, package or existing tutorial sentence changes. Every commit carries Executed-By |

## Picker results

Twenty-eight Year 8 racks made by the real engine from the Scenario 1 stand. Tutorial rows follow the engine's Crop Tree suggestions and its top-ranked rivals. The squares come from a copy of the picking rules. It matched the target logged by the actual player in every live Stage 3 case compared (nine different racks). Plan views: `picker/board0.jpg` to `picker/board3.jpg`. Cyan is new, pink is before, thick is bright, thin is shade. Light is the engine's index.

| Thinning | Rack | Before (edge) | New bright square | Edge | Light (interior median) | Nearest stump | New shade square | Shade light | Bright ÷ shade |
|---|---|---|---|---:|---:|---:|---|---:|---:|
| Builder’s four cuts | 1 | (1.25, 23.75) (1.25 m) | (8.75, 23.75) | 8.75 m | 0.038 (0.008) | 0.6 m | (11.25, 23.75) | 0.007 | 5.5 |
| Builder’s four cuts | 2 | same | (21.25, 16.25) | 16.25 m | 0.515 (0.010) | none in rack | (23.75, 16.25) | 0.014 | 36.5 |
| Tutorial, 1 rival per Crop Tree, no Year 4 work | 1 | same | (16.25, 21.25) | 16.25 m | 0.152 (0.012) | 0.6 m | (16.25, 23.75) | 0.009 | 16.7 |
| Tutorial, 1 rival per Crop Tree, no Year 4 work | 2 | same | (23.75, 18.75) | 16.25 m | 0.112 (0.014) | 0.5 m | (26.25, 18.75) | 0.006 | 17.7 |
| Tutorial, 2 rivals each, no Year 4 work | 1 | (3.75, 1.25) (1.25 m) | (16.25, 21.25) | 16.25 m | 0.146 (0.023) | 0.6 m | (16.25, 23.75) | 0.009 | 17.0 |
| Tutorial, 2 rivals each, no Year 4 work | 2 | same | (31.25, 18.75) | 8.75 m | 0.137 (0.023) | 0.2 m | (28.75, 18.75) | 0.006 | 23.4 |
| Tutorial, 1 rival, plus Year 4 cuts | 1 | (3.75, 1.25) (1.25 m) | (16.25, 21.25) | 16.25 m | 0.152 (0.015) | 0.6 m | (16.25, 23.75) | 0.009 | 16.7 |
| Tutorial, 1 rival, plus Year 4 cuts | 2 | (36.25, 1.25) (1.25 m) | (23.75, 18.75) | 16.25 m | 0.112 (0.014) | 0.5 m | (26.25, 18.75) | 0.006 | 17.7 |
| Tutorial, 2 rivals, plus Year 4 cuts | 1 | (3.75, 1.25) (1.25 m) | (16.25, 21.25) | 16.25 m | 0.146 (0.028) | 0.6 m | (16.25, 23.75) | 0.009 | 17.0 |
| Tutorial, 2 rivals, plus Year 4 cuts | 2 | (36.25, 1.25) (1.25 m) | (31.25, 18.75) | 8.75 m | 0.136 (0.024) | 0.2 m | (28.75, 18.75) | 0.006 | 23.4 |
| First three tutorial groups only (light) | 1 | (1.25, 23.75) (1.25 m) | (6.25, 28.75) | 6.25 m | 0.042 (0.010) | 1.1 m | (6.25, 26.25) | 0.007 | 6.4 |
| First three tutorial groups only (light) | 2 | same | (21.25, 16.25) | 16.25 m | 0.515 (0.010) | none in rack | (23.75, 16.25) | 0.014 | 36.5 |
| Light, 1 in 8 felled | 1 | (1.25, 26.25) (1.25 m) | (16.25, 21.25) | 16.25 m | 0.160 (0.012) | 0.6 m | (16.25, 23.75) | 0.007 | 23.6 |
| Light, 1 in 8 felled | 2 | (23.75, 3.75) (3.75 m) | (23.75, 6.25) | 6.25 m | 0.087 (0.014) | 0.9 m | (26.25, 6.25) | 0.008 | 10.6 |
| Heavy, 1 in 3 felled | 1 | (1.25, 38.75) (1.25 m) | (16.25, 31.25) | 8.75 m | 0.298 (0.034) | 1.2 m | (16.25, 33.75) | 0.123 | 2.4 |
| Heavy, 1 in 3 felled | 2 | (28.75, 38.75) (1.25 m) | (31.25, 11.25) | 8.75 m | 0.202 (0.040) | 0.6 m | (33.75, 11.25) | 0.017 | 11.8 |
| Very heavy, 1 in 2 felled | 1 | same | (16.25, 23.75) | 16.25 m | 0.572 (0.064) | 0.2 m | (13.75, 26.25) | 0.053 | 10.9 |
| Very heavy, 1 in 2 felled | 2 | (23.75, 1.25) (1.25 m) | (31.25, 33.75) | 6.25 m | 0.573 (0.060) | 1.0 m | (31.25, 36.25) | 0.044 | 13.0 |
| Cuts only within 2.5 m of the edge | 1 | (1.25, 18.75) (1.25 m) | (18.75, 33.75) | 6.25 m | 0.427 (0.008) | 21.1 m | (16.25, 33.75) | 0.015 | 28.1 |
| Cuts only within 2.5 m of the edge | 2 | (38.75, 18.75) (1.25 m) | (21.25, 16.25) | 16.25 m | 0.515 (0.009) | 17.0 m | (23.75, 16.25) | 0.014 | 36.5 |
| No cuts | 1 | same | (18.75, 33.75) | 6.25 m | 0.426 (0.008) | none in rack | (16.25, 33.75) | 0.015 | 28.2 |
| No cuts | 2 | same | (21.25, 16.25) | 16.25 m | 0.515 (0.010) | none in rack | (23.75, 16.25) | 0.014 | 36.5 |
| One interior tree | 1 | same | (11.25, 18.75) | 11.25 m | 0.029 (0.008) | 0.4 m | (11.25, 21.25) | 0.003 | 10.8 |
| One interior tree | 2 | same | (28.75, 21.25) | 11.25 m | 0.068 (0.010) | 0.5 m | (26.25, 21.25) | 0.003 | 23.4 |
| One small interior opening (4 trees) | 1 | same | (11.25, 21.25) | 11.25 m | 0.189 (0.009) | 0.1 m | (11.25, 23.75) | 0.007 | 27.2 |
| One small interior opening (4 trees) | 2 | same | (28.75, 21.25) | 11.25 m | 0.171 (0.012) | 0.5 m | (26.25, 21.25) | 0.003 | 52.8 |
| 12-tree interior gap plus 10 edge cuts | 1 | same | (11.25, 28.75) | 11.25 m | 1.000 (0.017) | 0.6 m | (16.25, 28.75) | 0.028 | 36.0 |
| 12-tree interior gap plus 10 edge cuts | 2 | same | (21.25, 16.25) | 16.25 m | 0.515 (0.010) | none in rack | (23.75, 16.25) | 0.014 | 36.5 |

- Every new bright square is at least 6.25 m inside the stand. No rack lost its bright or shade target.
- Wherever a rack has an interior cut, the chosen square contains a recorded stump within about 1.2 m. That is a genuine interior thinned gap, as asked.
- With no cuts, or cuts only at the edge, no such gap exists. The picker then uses the naturally bright strip between the racks.
- The brightest interior squares are usually that strip, so a cut square can rank about 13th of 72 for light. Choosing the cut square is right for this lesson.
- On screen the comparison is clear after the tutorial's own thinning: young spruce and ferns against bare shade (`tut2-bright.jpg`, `tut2-shade.jpg`). See N3 and N4 for the two weaker cases.

## Pin checks

- **Labels:** plain, none, spaces only, 120 wide characters, a timestamp, markup, emoji and right-to-left text. All stayed on one line, and markup was shown literally.
- **Places:** same rack, other rack, the (0, 0) corner, the shared boundary, a slope, dense bracken, behind the player and at the feet.
- **With other cues:** a tablet waypoint keeps the gold row while the pin has its own cyan row. The marker hides behind the raised tablet. It stays in the reduced HUD and goes in the hidden HUD.
- **Distinct:** the cyan pin is easy to tell from the gold lesson ring, yellow lens rings, blue Crop Tree paint and the pale planting ring. The planting preview is a similar blue but a different shape (`spadeP-close.jpg`).
- **Checks:** standing on the pin and looking down ticked nothing (`seamB-feet.jpg`). With the pin on the gold patch, both checks still completed in order (`samespot-shade.jpg`).
- **Other walks:** free walk with the spade, first guided walk, second-half walk and closing walk all worked with a pin.
- **Bad data through a relay:** null, duplicate members, duplicate pins, NaN and infinity, unknown rack, outside the rack, wrong types, over-large integers and control characters. All ignored the pin and the walk carried on. A valid pin through the same relay appeared, so the relay was really changing the data. The one exception is N2.

## Can the tests fail?

| Deliberate break | Caught by |
|---|---|
| Pin on a rack boundary rejected | StandMapPinUsesItsOwnRack… |
| Edge margin set to 0 | GapRejectsBrighterCuts… (all 5 cases) and WithNoCuts… |
| No retry after a duplicate pin member | DuplicatePinMembers… |
| Label limit raised to 200 | PinLabelLimit… |
| Unknown members accepted | BadPinIsOptional |
| Darker comparison no longer protected | WithNoCuts… |
| Marker drawn when behind the eye | GroundPinAndInteriorLesson… (PlayMode) |

Everything was restored. The Git diff is empty and the 42 tests pass again.

## Morning playtest regression

One walk at 1920x1080 in this player. Sky, loading screen, spade preview, planned sapling, sensitivity (the same movement turned 12° at 100% and 3° at 25%) and tablet all behaved. Ticks were checked in the Stage 3 walks. Pictures: `regress-*.jpg`.

## Findings (none blocking)

- **N1 · Moderate · The ground marker trails the view by one frame while you turn.** At about 12 frames a second the scene moved 55 px while the pin moved 0, then the pin caught up (`closeQ-move2.jpg`). At rest it matched the scene to within 1 px. To see it: pin a far spot in a dense stand and swing the mouse up and down. The marker appears to slide, more so on a slow computer. Likely cause: the pin is projected during the HUD update, before that frame's camera turn. Suggested fix: project it after the camera has moved.
- **N2 · Minor · A number too large to read stops the walk.** `"x":1e999` inside the pin ends the walk with `CCF_BRIDGE_STOP JsonReaderException`, because the retry still has to read that number. This is the one bad-data case that did not keep walking. The server refuses such values, so a player cannot reach it, and no data is lost. Reproduce with `b_ovf`.
- **N3 · Minor · Weaker contrast after a heavy thinning.** With 1 in 3 felled, Rack 1's shade square has only 2.4 times less light and still holds some seedlings (`third1080-shade.jpg`). The unchanged shade rule takes the nearest covered square, not the darkest. The earlier edge target had a ratio of 29.
- **N4 · Minor · Faint difference after a very light thinning.** With only three trees felled, the interior gap is 6.4 times brighter than the shade but the plants look much alike (`pocket720-bright.jpg`, `pocket720-shade.jpg`). That reflects the light thinning itself.
- **N5 · Minor · An emoji in a label shows as a missing-character box** (`cornerA-entry.jpg`). The Stand Map button sends no label today.
- **N6 · Note · The pin is not drawn on the tablet map.** This was not requested.
- **N7 · Note · The marker shows through trunks.** The handoff says so, and it helps in bracken.

## Not tested

- The complete EditMode and PlayMode suites and a fresh player export, as instructed.
- The native desktop launcher, Windows, the laptop, other screen shapes, and speed. Frame rates here were affected by running walks side by side.
- The full tutorial clicked through on the page. Its thinning choices were carried out through the real engine instead.
- The after-thinning and Stage 2 follow-up walks with a pin, and racks that are not rectangular.
- Stage 3 page walks used the page's own walk helpers, like the builder's. The hillside walk used the real Walk button.

APPROVED
