# Independent review: 3D walk top-line figures (`hud`) in `rack-map-summary`

- **Commit reviewed:** `6e38efc032996e3b538746d3a86f59bff31076e2`
- **Base:** `8b75fac7b84964dc1a96dc37ac4fa7b4ae7b549f`
- **Date:** 2026-12-31

## Short answer

The server code is right. Every figure I compared matched the Stand Map, and I found nothing to change in it.
One required check is too weak: the server can send a wrong deadwood log count for a woodland without decay
tracking and all the new tests still pass. That needs a small test-only repair.

## Findings

### B-1. Blocking: the log-count check without decay passes with a wrong count

`Tools/MultiRackSitkaP1Lab/tests/UnityBridge.Tests/RackMapHudTests.cs:34-38` (comparison at line 95)

The only woodland tested without decay is storm-free, has Money off, and advances one year. Every dead tree there
is a natural death, so the number of logs equals the number of natural deaths. The check cannot tell them apart.
This count is the figure Scenario 1 will normally show.

To reproduce:

1. In `src/Ui/MultiApi.UnityBridge.cs:281`, change `canopy.FallenDeadwoodCount` to `canopy.CumulativeNaturalDeaths`,
   the field just before it in the same record.
2. Run the bridge tests with `--hud`: all 118 checks pass. Run them with `--bridge`: everything passes. No other test
   file reads `hud`.
3. Run that server without decay and with Money on. Fell one tree with "Leave as Deadwood". The Stand Map shows
   `1 log` for Rack 1. The altered server sends `0`.

Suggested repair (tests only): also check a woodland without decay with Money on, after one felled stem is left as
deadwood. A storm or a salvage would work too. Assert that at least one rack's log count differs from its
`cumulativeNaturalDeaths`, so the case cannot weaken later. This also covers Money on without decay, which no
committed test covers now.

### N-1. Note: README wording for the hours text

`Tools/MultiRackSitkaP1Lab/tests/UnityBridge.Tests/README.md:163`

`remainingLandownerHoursDisplay` (`39.8 hrs (2388 min)`) is called "Stand Map text". It is in the Stand Map's API,
but the page never displays it. The page displays `landownerHoursDisplay` (`39.8 / 40 hrs`). The number is the same.
"Stand Map API text" would be accurate. The Unity line should format `remainingLandownerMinutes` or choose its text knowingly.

### N-2. Note: volume and log count cover different things

With decay on, volume includes standing and fallen deadwood, but the count includes fallen logs only. This follows the
brief and the README states it. A rack can correctly show 0 logs and a volume above zero, so the Unity
line must not present the two as one measurement.

## What I ran

I built base and final from `git archive` copies with SDK 8.0.133: 0 warnings, 0 errors. Large artwork was replaced by
one-byte stand-ins in those copies only. I ran the real servers over HTTP and gave both the same commands. At
each step I compared the old and new replies, the final server's figures with its own Stand Map API, and the log count with the
text produced by the page's own `deadwoodCountText` function.

| Check | Result |
|---|---|
| Scenario 1 starter and replica, 2 racks: marks, approved plan, felling, Years 0 to 8, save and reopen | Match |
| Walk in progress, real 60-second lease | Six reads. Lease kept counting down, walk and Stand Map replies byte-identical across the five reads before a mark. Contract 2 |
| 4 racks with storms, decay on and off, Money on: felling with one stem left as deadwood, two rounds of salvage, save and reopen | Match. Salvaged logs leave the count, and the volume when tracked |
| 4 racks with storms, decay on, Money off, Years 0 to 15, save and reopen | Match. `economy` null |
| Scenario 2 (both versions), all four presets, 7-rack mixed woodland | Match |
| Landowner work: pending, approved, done, reopened, next year, Money switched off | 2400, 2400, 2388, 2388, 2400 minutes, then null. Cash and minutes match the Stand Map |
| Old reply against new reply, every state above | Identical text after removing `hud` and the random session ID. `hud` is last |
| Three readers during 285 counted write steps over 19 woodlands, 30 seconds | 10,282 reads. 10,041 matched a recorded state with 0 mismatches. 241 fell on in-between states I had not recorded, so they were not compared |
| New `--hud` tests, unaltered | 118 checks pass |
| 13 deliberate breaks | 12 caught, 1 missed (B-1) |

The 12 breaks caught: fallen-only volume, area sent without decay, crown-covered area, used instead of remaining minutes,
opening cash, balances always null, unknown sent as 0, standing stems counted as logs, lease polled, lease renewed,
revision check removed, racks matched by position.

Rack area matched my own calculation from the rack outline. Volume matched the sum of the active stems, within the
Stand Map payload's rounding.

**Reading the code:** both readings are taken under the host lock that Stand Map commands also hold. A missing tracked
summary gives null, never 0. No `src/Core` file changed, and only the four allowed files did.

**Current Unity client** (`feat/unity-3d-walk-planting-polish-20261230` at `ef881acbf`): it does not request
`rack-map-summary` yet. Its shared reader accepts extra members, refuses only duplicate names, and allows 8 MB. The largest
reply I saw was 168 KB, and `hud` added at most about 1 KB.

**Supplied results:** I read the end of the final bridge suite log and the build results. I did not repeat the full suite.

## Not tested

- The Unity player, Windows, and the page in a browser. I ran its count function outside the browser.
- `ElevationGridRoutes` and `quick-mark-api.mjs`, which the brief said not to repeat.
- A real woodland with a missing tracked summary. Normal play did not produce one; only the committed detached test covers it.
- Every in-between state in the simultaneous read and write test, as noted above.

NEEDS CHANGES
