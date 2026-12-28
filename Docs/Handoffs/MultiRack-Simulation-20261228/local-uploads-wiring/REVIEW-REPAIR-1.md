# Independent review of repair 1 · local survey upload wiring

**Commit reviewed:** `62514dbbf4a52a648198345f8b4e476eb89c9c0a`. The previous review covered `7efcd6585e761afeb36a4c51ec05d6efc7a17165`. Feature base `aed74120cb2d133e0fcd34a9919999e80631ce61`.

INTEGRATION DECISION: APPROVED

The blocking finding is fixed. The player can no longer lose the import window with repeated Escape, and extra clicks on the upload button no longer reach the Starting Menu. I found nothing blocking.

## Blocking

None.

## The previous findings

| Finding | Result |
|---|---|
| B-1, label test passed on invisible labels | Fixed. The original stylesheet fault now gives 113 passed and 1 failed, at the tree list check. |
| Note 1, two Escape presses while opening | Fixed. Eleven Escape key presses, including a held key, left the window open. |
| Note 2, second click reaching the menu | Fixed at every timing tried. |
| Note 5, species mapping label | Fixed. Labels matched the engine's own record for each name. |

With the reviewed version of `survey-upload.js` served instead, the new handover part gave 4 passed and 7 failed. With the old `woodland-inspection.js`, the species mapping check failed. The new tests therefore detect the old faults.

## Notes, not blocking

1. **The visibility helper has limits.** I tried 23 stylesheet faults of my own on the painted labels. It caught clipping, masks, filters, zero scale, zero width, near-matching colours, 5% and 12% opacity, hidden panels and a full-screen cover. These still passed:
   - a solid cover whose brightness keeps changing. The two screenshots differ because of the animation, although the text is hidden
   - a cover over the right-hand 60% of the label
   - text shrunk to 1 px
   - 20% and 30% opacity, which leave the text faint

   No product style does any of this to these labels. The start-up loading screen is waited for before checking. To tighten it, take two screenshots before hiding the text and require them to match, and require changed pixels across the width of each word. One further fault, a cover inside a sideways-scrolling panel, missed one label only because my cover scrolled away from it.
2. **A reply that never arrives leaves the window locked.** If the server accepts the open request and stays silent, Escape and Cancel do nothing. Reloading the page recovers. Cancel was already disabled in this state and the rest of the page was already waiting. A time limit on the request would be a sensible later improvement. A dropped connection or any error reply unlocks the window normally.
3. **The estimate label touches the species name** in the mapping table, with no gap. It is readable.
4. **A 120-character species name without spaces** pushes the survey page sideways. The name itself causes this, not the new label.

Notes 3, 4 and 6 of the first review are unchanged. The comma-only file remains a separate Core task.

## What I ran

All Chromium work used `CCF_ANGLE=gl`, isolated servers and at most two runs at once. My faults and scripts were in a scratch copy or served responses.

| Check | Result |
|---|---|
| Release build | 0 warnings, 0 errors |
| Repaired tests unchanged, parts `paint` and `handover` | 22/22 at each of 1920x1080 and 1280x720 |
| Import part with the original B-1 fault, 1280x720 | 1 failure, at the right check |
| Import part with all estimate and missing-value labels clipped away, 1280x720 | 6 failures, as it should |
| Paint part with the survey covered, 1280x720 | 6 failures, as it should |
| Paint part with the builder's `covered` fault, 1280x720 | 8 passed, 3 failed, as the handoff says |
| Helper false alarms | None in 60 checks at each size with the page slowed 8 times and panels scrolled to alternate ends. Rows at the top, middle and end of a long list were all seen under the sticky heading. |
| Escape and failed opening | 38 checks passed at each size. Covered a 409, a 500 page, a cut-off reply, a dropped connection, a fully lost connection, and a lost reply where the survey had opened, from both the menu and Inspect. Each ended on the survey or on an explained problem that Cancel or Escape could close, with focus returned. The only two failures at each size were the driver's general "no errors" checks, caused by the replies I faked. |
| Clicks, focus and reopening | 111/111 at each size. Triple clicks 0 to 400 ms apart, with the page responsive or stalled for 200 or 600 ms, from the menu and from a woodland. Also six reopenings in a row, double Cancel, held Enter, and a survey already open. The woodland was unchanged. |
| Species mapping | 8/8 at each size. One CSV and one GeoJSON file mixed recorded, estimated and missing species, with names containing HTML, quotes, `__proto__`, non-English letters and different capitals. All appeared as plain text with the right label. |

## Handoff and limits

The statements I checked are true: the before and after handover counts, the fault results, the frozen DLL fingerprint, the changed file list and the clean trial merge with the named satellite commit. The handoff says the mixed species label was only inspected in code. It has now been run and works.

All changed files are within the limits. The added lines contain no inline styles, outside links, personal names or home paths, and no forestry or money calculation in the browser. All eight feature commits carry an `Executed-By` trailer.

## Not tested

- The full suites the coordinator had already passed on this commit, including the `return` part.
- The builder's other seven paint faults, which I read from the handoff but did not rerun.
- Windows, the launcher, Unity, screen readers, real drone exports and browsers other than Linux Chromium.
- The Inspect entries as the player sees them today, since they are hidden. I showed the menu entry with a test-only style and triggered the woodland entry from the page.
