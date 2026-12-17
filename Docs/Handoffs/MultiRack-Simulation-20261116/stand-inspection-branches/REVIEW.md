# Review of Stand Inspection with bare branches

Reviewed `d151ac1403ae38d43b7c33f3a8deb43888003af5` (code `78d94472e29b68e031cde5cbf72e467606b1029b`) against base `588ebf8b1dd1bc993b57d1c9a58e1940f95232f4`.

The view itself is sound: true positions at 1×, bare branches, solid stumps, correct neighbours at every radius and a clean return to the stand. Four faults around it need repair.

Paths below are under `Tools/MultiRackSitkaP1Lab`. `turntable.js` is in `src/Ui/multi/map/view25d`; `main.js` and `multi.css` are in `src/Ui/multi`.

## Findings

### F-01 Blocking: Crop leaves pale rings around larger unmarked trees

`turntable.js:2179`. With Crop on, only rings with the role `ordinary` are hidden. An unmarked tree at least 1.1 times the selected tree's diameter has the role `large`, so it keeps a pale dashed ring. The reference prototype `946b153c` hides the ring of every unmarked, unranked tree that is not a candidate, whatever its size.

1. Start Scenario 1, find R1-3 and press I.
2. Turn on Crop in the new panel.
3. 32 pale "Large neighbour" rings stay beside 6 yellow candidate rings.

The tests do not catch this. `tests/inspect-stand-clarity/drive-branches.mjs:149` checks only that the key `ordinary` has gone, and `inspect-stand-clarity.test.mjs:237` expects the large rings to stay. If the owner wants those rings kept, this becomes a design choice and needs no code change.

### F-02 Blocking: clicking a rival's trunk often does nothing

`turntable.js:2710` (`stemShapeOf`) and `turntable.js:2885`. The trunk's click area runs from the ground to the recorded crown base. The engine gives no crown base above zero for any of the 252 trees in the stand tested, in year 0 or year 1, so that area is empty. For trees built from several parts, only the branch part is tested for clicks. The old full crown hid this gap; the bare trunk is now the obvious thing to click.

1. Start a mixed stand, find R1-6, mark it as a Crop Tree and press I.
2. Click each rival's trunk about 2.5 m above the ground.
3. Only rival 1, a beech, is ticked. Rivals 2 to 5 do not respond to a click or to hovering.

Across 4 selected trees with 5 rivals each, 168 of 320 points along the rivals' trunks gave no response, against 59 of 320 on the base. The lowest third was already mostly unresponsive on the base (20 of 120 points responded, 17 now). Keys 1 to 5 and the side panel still tick rivals. The unit tests supply a crown base height, so they pass.

### F-03 Blocking: the new panel covers the tree details shown on hover

`multi.css:1427` and `turntable.js:2873`. Both sit at the top left of the map. The panel covers 41% of the details box at 1920×1080 and 36% at 1280×720, hiding parts of the tree label, species, diameter, height and crowding share. Nothing covered it on the base.

1. Find a Crop Tree with rivals and press I.
2. Hover over a rival's branches.
3. The details box opens underneath the panel.

The browser check for the panel's position (`drive-branches.mjs:104`) never hovers over a tree.

### F-04 Blocking: Tab stops moving between candidates after using the new panel

`main.js:3385`. Tab is left to the browser while focus is in the panel.

1. Press I on a tree and click Crop in the new panel.
2. Press Tab. Focus moves to Habitat, then to the side panel button. Only the third press moves to another candidate.
3. Use the same Crop switch in Overlays instead. The first Tab moves to another candidate, as it did on the base.

After a slider, Tab goes to the next control. The panel also cannot be reached by keyboard alone: Tab from the map moves between trees and F6 visits only the map and side panel. Once focus is in the panel, its controls do work by keyboard.

### F-05 Note: Space on "Show stumps" can add trees to the Fell plan

`main.js:3385`. Tick two rivals, click "Show stumps", then press Space. The two rivals join the Fell plan and the checkbox does not change. The orders can be undone. Space already behaves this way on other buttons on the base, but it is the usual key for a checkbox.

### F-06 Note: two entries in the ring key look the same

"Selected tree" and "Neighbour" both show a plain white ring.

### F-07 Note: some rings have no tree or stump

Trees beyond the chosen radius that block the view are hidden, but their rings stay. One view at 10 m hid 24 such trees.

### F-08 Note: browser graphics warnings on first opening, also on the base

With motion enabled, the console shows `GL_INVALID_VALUE: glGetProgramiv` 24 times, against 36 on the base. Nothing visible was wrong. The new browser check uses reduced motion and does not see them.

## What was checked

- **Build:** the Release build had no warnings or errors. The module graph passed with 47 modules and no cycle. The reference library hash is unchanged.
- **Scope:** all 16 changed files are permitted. The whitespace check passed. No personal names or host paths were found in the added lines or commit messages. The full source and test changes were read; no unrelated check was seen to be weakened.
- **Tests run again:** eight Node files passed, covering the turntable, Branches, clarity, in-stand inspection, stem joints, Wave 2 inspection, candidate cycling and Stage 1 lessons.
- **Browser:** Scenario 1 Sitka at 1920×1080 and a mixed stand at 1280×720, with the base build beside them for Scenario 1.
- **View:** it opens at 1×, 8 m and 1 m stumps with six bare trees. Beech and oak branches read clearly. Marked neighbours become stumps and keep their rings and markers.
- **Data:** the neighbours at 5, 8 and 10 m match a separate calculation from the engine's data. Positions, height, diameter, crown radius and rank order agree.
- **Controls:** each works by mouse and by keyboard once focused. The camera stays still. Spread returns to 1× on reopening; the other choices last. Candidate rings keep their recorded radius with Crown rings off.
- **Closing:** 12 rapid open, change and close cycles left the stand, camera and graphics memory as they began.
- **Work during inspection:** ticking by key, adding to the Fell plan, approving, carrying out the work and advancing a year all worked.
- **Layout:** the panel stayed clear of the other fixed controls at both sizes, after resizing and with the side panel collapsed.
- **Loading:** Stand Inspection could not be opened while tree models were held back. With the oak and Sitka models failing, the page showed its existing reload message.

## What was not checked

- The full browser journeys (Branches, Stage 1, Wave 2, startup veil, recovery) and the view25d slice were not run again. Their results are the builder's.
- The exit times and the two Stage 1 layout failures reported by the builder, including the claim that they also occur on the base, were not measured again.
- The panel beside an open lesson was not tried by hand.
- Clicking another tree does not change the selected tree during inspection. That code is unchanged, but the base was not tried.
- Only Chromium was used. At 1024×640, outside the required sizes, the panel touches the top bar.
- Core.Tests, Phase1.Save.Tests, selftest.sh, the full 2D gate and Unity were skipped as instructed.

NEEDS CHANGES
