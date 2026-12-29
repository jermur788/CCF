# Review: stem form portraits in the Tree panel

Reviewed commit `07d9e0f6376ddde8fdbdc3abd330b77cb68c677c` (code `4cf1578ce2d3a266436247a80f10d84b0b86aba1`, base `6adf559d19027d4b94a50011d332868b90317d20`).

No blocking findings.

## What I checked

- **Scope:** two display files, four portrait test files and the handoff changed. Nothing in the simulation, saves, tutorial, map or CSS changed.
- **Drawings:** all 24 new drawings match the approved files exactly. All 24 old ones match the base exactly.
- **Playing Scenario One at 1920 × 1080 and 1280 × 720:** straight, coarse, forked and swept trees showed the right picture. Each picture matched the stem icon.
  - Marking and unmarking Habitat and Crop, and going straight from Crop to Habitat, always updated the picture.
  - 60 quick selections in a row never left an old picture behind.
  - After pruning, a forked tree stayed forked and a straight tree changed to the pruned picture.
  - Saving, unmarking, advancing a year and loading brought back the right marks and pictures.
  - The portrait and header did not move between forms. There were no console or network errors.
- **Breaking the rule on purpose:** eight separate faults in temporary copies all made the portrait test fail. They covered form ignored, pruning before form, Crop before Habitat, candidate counted as a mark, defect note read without its class, stale picture, dead tree given a picture and two drawings swapped. The unchanged copy passed 32/32.
- **Changed test expectations:** the builder's account is correct. The base browser check fails on the long title. With only the title corrected, it fails on the Close button overhang (238 against 234 pixels). The new checks still caught an oversized title, a long role line, a wide title block and a wide portrait.
- **Release build and privacy:** the build had no warnings or errors, and the server sent the changed files exactly. The 63 modules have no import cycle. I found no private paths, names or emails in the files, images or commit messages.

## Notes, not blocking

1. **A misplaced Close button would not be noticed.** The new overflow limit follows the Close button. When I moved the button 60 pixels right, onto Mark as Crop, the changed overflow check still passed. The old check could not protect against this either, because it already failed with the button in its normal place. This change does not move the button. A fixed allowance of a few pixels would close the gap.
2. **Pruning can change a swept tree's form.** Pruning R1-1 changed its record from minor sweep to straight bole, so it then showed the pruned picture. The simulation works out form again from crown proportions. That rule was there before, and the icon and portrait agree.

## Not checked here

- No starting tree has a cavity, so I did not see that picture in play. The portrait test covers it.
- I played with Sitka spruce only. The other five species, and dead and felled trees in play, rest on the builder's live checks and the portrait test.
- Rebuilding the pinned core library here gave a different file hash, so I used the builder's copy, which has the required hash. This change does not touch that library.
- Windows was not tested.

APPROVED
