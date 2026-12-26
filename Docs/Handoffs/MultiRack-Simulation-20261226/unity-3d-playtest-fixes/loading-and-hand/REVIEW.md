# Independent review: walk loading title and spray-hand thumb

Reviewed commit: `f57ee2d41becfe5abaa459b63791ead44523e2ec` (last code commit `503e76fb1`), against base `84086194b14ff07eb0138691e3c4738f712b5042`. Read-only review. Nothing under review was changed.

## Result

Both requirements are met at 16:9. There are no blocking findings. The main note is that the new title is cut off at the left on 4:3 and 5:4 screens, where the old one was not.

## What I ran

- Ten launches of real Linux players, one at a time through the lock wrapper: seven of L84 (new) and three of L82 (before). None logged an exception. The nine launches with a 2D host all exited 0 with one unlock. The standalone one was stopped by its process number once it was open.
- Four full can walks: new and before, each at 1920 × 1080 and 1280 × 720. All three colours were standing, aimed and sprayed. All 12 marks reached the 2D host and were undone.
- Six launch recordings at 30 frames a second: new at 1920 × 1080, 1280 × 720, 1280 × 960 and 1720 × 720, before at 1280 × 960, and new at 1280 × 720 with no 2D host.
- 285 raw screenshots, plus my own Chromium renders of the browser title from the current `origin/integration/2d-sim` files at four sizes.
- My own comparison of the old and new spray mesh files, and my own calculation of what the thumb test measures.

I did not repeat the EditMode suite. I read its result file (742 of 742 passed, the four new cases included) and found no C# errors in its log. I did not run Unity with the tests deliberately broken, and I did not test Windows.

## Loading screen

- At 1920 × 1080 the edges of the rule and each title line match my browser render within 1 pixel, and the loading label within 2. The bar matches at (378, 830). The fonts, stagger, gold rule, shade and bar colour also match.
- The bar was in its calculated place at all four recorded shapes. Between the native splash and the UI frame no pixel outside the bar changed by more than 24 of 255 levels, so nothing jumps.
- The recordings show the black starting window, then the picture, then the fade into the walk. There is no blank or bright frame between them. The label is small but readable at 1280 × 720, the same size as in the browser.
- The standalone walk uses the same picture and also opens correctly.

## Thumb

- The outer segment now looks the right length. In the old view it read as a short stub turned away from the player. Now the whole nail and the length behind it are visible.
- **How visible it is:** modest at normal size. By the builder's measurement the outer segment is about 5 pixels longer at 1080p (37 to 42). Side by side the difference is clear, helped by the thumb sitting higher on the cap. Without the old picture beside it, a player would see a natural thumb rather than notice a change.
- The grip looks natural in all three colours, standing, aiming and spraying, at both sizes. I saw no gap, sinking, or stretched nail or skin. The index finger is still on the trigger.
- Mesh: UVs, polygons, material slots, texture references, axes, scale, outer bounds and the 19,590 triangles are identical to the old file. Only 1,310 of 9,797 points moved, by at most 15 mm. There are no sharp folds. The `.meta` files and GUIDs are unchanged. The old mesh matches the workshop original exactly.

## Do the new tests catch a break?

- **Thumb test: yes.** My calculation gives a ratio of 0.576 for the old mesh, which fails the 0.62 limit, and 0.661 for the new one, which passes. The fixed hand position in the test matches the one the game calculates.
- **Bar test: yes for the position formula**, because its expected values are written out separately. See N2 for what it does not cover.

## Findings

**N1. NOTE (medium): the title is cut off on 4:3 and 5:4 screens.**
`Assets/ForestPrototype/Art/WoodlandUpgrade/Splash/Resources/CcfOpeningTitle.png`, with the centred crop at `Assets/ForestPrototype/UI/Resources/ScenarioOneUi.uss:518`.
To reproduce, start L84 with `-screen-width 1280 -screen-height 960`. The "T" of THE is missing and the "C" of Continuous is clipped, in both the native splash and the UI. L82 shows the full title at that size. `Tools/Build/S1B/compose_opening.sh` says the old lettering was placed to survive every crop from 4:3 to 21:9, and that protection is now lost. By calculation, clipping starts at shapes narrower than about 1.37:1, so 16:9, 16:10 and 3:2 are safe. 21:9 was tested and is fine.
It is not blocking because it is cosmetic, lasts only while loading, and affects uncommon screens. Matching the browser there needs dark bars around the picture in the native splash too, which is outside this task's fence. The handoff should state the limit.

**N2. NOTE (low): the bar test does not check the picture or the style.**
`Assets/ForestPrototype/Editor/RackFirstWalkTests.cs:21`. It checks only the `OpeningBar` formula. It would still pass if the old picture came back, or if the bar's style classes were removed.

**N3. NOTE (low): the old picture script and the source record are out of date.**
`Tools/Build/S1B/compose_opening.sh` still writes the same PNG with the old lettering, so running it would undo this change. `Docs/Handoffs/Unity-Visual-Overhaul-20261216/PROVENANCE-AND-LICENCES.md:165` still names Liberation Serif and the old checksum. Both are outside the fence and need a follow-up. The new steps exist only in the evidence folder (`title/make.py`, `title/render`).

**N4. NOTE (low): the new thumb pose is not in the asset workshop.**
The pose (`hand/fixed2.json`) and its working files are only in the evidence folder. `~/CCF-Asset-Workshop/fp-hand-v3-20261224` still holds the old pose, so a future export from there would bring the short thumb back.

**N5. NOTE (cosmetic): a few bright pixels under the thumb.**
In the standing view at 1080p, a row of about six bright pixels shows on the metal collar just under the thumb tip. The old thumb covered that spot. It is visible only when magnified.

## Fence and privacy

All 17 changed files are inside the allowed folders. I found no personal names or absolute home or media paths in the text changes, commit messages, spray mesh or image metadata. No licence copy was left in the evidence configuration folder. My checkout is clean, and none of my processes are still running.

APPROVED
