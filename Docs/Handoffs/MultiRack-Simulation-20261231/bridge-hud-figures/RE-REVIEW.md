# Independent re-review: 3D walk top-line figures (`hud`) in `rack-map-summary`

- **Commit reviewed:** `22b7c2639ded816f79a1f3ac1d910fe828f5a6b5`
- **Previously reviewed:** `6e38efc032996e3b538746d3a86f59bff31076e2` (NEEDS CHANGES, see `REVIEW.md`)
- **Base:** `8b75fac7b84964dc1a96dc37ac4fa7b4ae7b549f`
- **Date:** 2026-12-31

## Short answer

Both points from the first review are fixed. The tests now fail when the server sends the wrong deadwood log count for
a woodland without decay tracking. The server code has not changed. I found no new problems.

## Findings

No blocking findings and no new notes.

### B-1 (blocking in the first review): fixed

The tests now also start a woodland without decay and with Money on, fell one tree and leave it as deadwood.
They require exactly one log in the first rack, and require that number to differ from both natural death counts, so
the case cannot quietly weaken later.

To check it:

1. In a scratch copy, change `canopy.FallenDeadwoodCount` to `canopy.CumulativeNaturalDeaths` at
   `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.UnityBridge.cs:281`.
2. Build and run the bridge tests with `--hud`.
3. They stop with `MA-A untracked log count only`, called from the new retained-log case
   (`RackMapHudTests.cs:52`). Before the repair, this same change passed.

### N-1 (note in the first review): fixed

The README now says `remainingLandownerHoursDisplay` is Stand Map API text and that the page shows
`landownerHoursDisplay`. The page code agrees.

### N-2 (note in the first review): still applies to the Unity part

Volume includes standing deadwood and the log count does not. This follows the brief and needs no server change.

## What I ran

SDK 8.0.133, in a scratch copy of this commit, since deleted. Artwork was replaced by one-byte stand-ins in that copy
only. Every build had 0 warnings and 0 errors.

| Check | Result |
|---|---|
| Unaltered `--hud` tests | 140 checks pass (118 before the repair) |
| Wrong source: all natural deaths so far (the exact B-1 change) | Caught, in the new case |
| Wrong source: this year's natural deaths | Caught, in the new case |
| Wrong source: first rack's count used for every rack | Caught, in the earlier case |
| Wrong count: first rack sends natural deaths plus one | Caught, in the earlier case |
| Count always missing | Caught, in the earlier case. The test stops on a null error, not a named check |

**What changed since the last review:** only `RackMapHudTests.cs` and that folder's `README.md`. The whole `src` folder
is identical. Against the base, only the four allowed files differ.

**Earlier checks:** none removed or weakened. The only other edit moved the approve and carry-out steps into a shared
helper that sends the same two commands.

**Supplied results, read but not repeated:** the full bridge suite and `ElevationGridRoutes` logs for this commit both
pass. Compared with the logs from before the repair, the only difference is the new `hud` check count.

## Not tested

- The full bridge suite and `ElevationGridRoutes` were not run again by me, as instructed.
- The Unity player, Windows and the page in a browser.
- The wider server checks in `REVIEW.md` were not repeated, because the server code is identical.

APPROVED
