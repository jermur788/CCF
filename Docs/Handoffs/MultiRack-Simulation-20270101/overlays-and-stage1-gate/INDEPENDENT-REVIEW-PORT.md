# Independent review: Stand Map overlays and Stage 1 gate port

- Commit: `b8f5c62a5f7fdbec1bf5c9cd783ebad2a6c27423`
- Base: `1a52ffbe87f453e874cfee1b78fc167bbabaac1f`
- Scope: is the approved range `722b4b6d8..25982b668` correct and complete on this base, and did anything else come with it.
- Method: read-only review, own Release build (SDK 8.0.133, 0 warnings, 0 errors), own headless Chromium probe using real clicks and keys.

## Requirements

| # | Requirement | Result | Evidence |
|---|---|---|---|
| 1a | Crop and Habitat rings show through F and the Overlays switches at both sizes, with at least one ring 75% clear | VERIFIED | Steps 2 and 10 at 1280x720 and 1920x1080. Best ring 100% clear in every case. 60 points per ring, counting every painted map control and label as cover. |
| 1b | Works with this base's TOOLS box and Select Tree | VERIFIED | TOOLS box visible in every measurement and no ring behind it. Also held after pressing Inspect Cell and then Select Tree, in the Regeneration lens, with the card minimised and in overhead view. |
| 1c | Step 10 before the 3D walk | VERIFIED | Crop: 17 rings (0 on the base). Habitat through the switch: best ring 100% clear (0% on the base at 1280x720). The desktop walk receiver was simulated. |
| 2a | Undo to zero cannot reach Step 10 | VERIFIED | Each of five Undo presses returned the matching earlier card. At zero marks Step 2 showed with no finish button, also after F5. The base fails this probe and reaches Step 10 with no marks. |
| 2b | Loading an empty starter cannot keep Step 10 | VERIFIED | Loaded from Steps 9 and 10, and both returned to Step 2. Removing only the Habitat mark returned to Step 4. Loading the marked save, or redoing the marks, restored the saved step. |
| 2c | Pause and skip cannot bypass the marks | VERIFIED | At Year 4 with no marks Stage 2 did not open. Stage 1 resumed at Step 2. |
| 2d | Marks made while paused are accepted | VERIFIED | Resume reached Step 9 with its finish button. After a paused cut and skip to Year 4, Stage 2 opened. |
| 3a | Only the ported files changed | VERIFIED | The 12 files match the original range exactly. Changed lines under `Tools` are identical to the original range. The last commit touches only the README. |
| 3b | No Scenario 1 card wording or protected paths changed | VERIFIED | No change to lesson, curriculum, HTML or CSS files, `Assets`, `Packages`, `ProjectSettings`, `src/Core/Phase1` or `.p0ref`. |
| 3c | Trailers and privacy | VERIFIED | All 14 commits have `Executed-By`. No names, handles or absolute host paths in added lines. |
| 4 | No references to things missing on this base | VERIFIED | Every element ID and the helper names checked in the changed product code exist here. No page errors in any probe run. No Survey pin, bottom bar, extra Skip choice or walk planting code came across. |

Requirement 2 was checked at both sizes. Existing logs for this commit were spot checked (`summary.log` and the gate, skip, paused and loadbypass driver runs) and agree with these results.

Probe logs and screenshots: `~/ccf-scratch/overlays-port-20270101-evidence/review/`. The `base` folder there holds the same probe run with the five product files from the base commit. Its failures are expected and show that the probe detects both original bugs.

## Findings

No blocking findings.

Notes:

1. Habitat rings are thin, dashed and green, so they are harder to see against foliage than Crop rings. This styling is unchanged by the port. The 75% check measures cover, not contrast.
2. At Step 10 before the walk, the Crop switch now shows rings in the area labelled "Opens after your 3D walk". This is the approved behaviour and the walk test expects it.
3. The README already records one owner decision: older saves with both racks thinned, and removals both before and from Year 4, are accepted without the original marks.

## Unverified

- Native desktop session, real 3D walk, Unity and Windows.
- Historic saves, and the older-save allowance in note 3.
- Stages 2 to 4 and Woodland Builder rings were not repeated by this review. The existing driver runs cover them.

APPROVED
