# Independent re-review of 2D performance P1/P2

INTEGRATION DECISION: NEEDS CHANGES

Reviewed `d4820726fc9bfcf11dbc8a9f4b21c0b7f134014f` against `837a67863c6f4f61640952eb6cd8648adc689874`, focused on the repair. The review checkout differed only in this report.
The first review of `cbab0585c` was NEEDS CHANGES with its report at commit `905079ab5`.

## Blocking findings

Paths below start in `Tools/MultiRackSitkaP1Lab/src/Ui/multi` unless stated otherwise.

1. **A late cell refusal can roll the displayed woodland back a year.** In the two-rack starter, have another API client mark MA-A-0001 Crop. In the original page inspect a cell and hold the stale request's 409 body after headers, using the network control in `late-replies.mjs`. Click Re-read, then Advance Year. Wait for year 1, release the body and open Tree. The page returned to year 0 while the server stayed at year 1. In a separate run, unmarking after a refresh left the page at plan revision 1 with Crop restored while the server was at 2 without Crop. At `modes/interactive.js:129–132` the refusal applies a whole older view without the new check. I saw no server data loss.
2. **A late successful cell read mixes years.** In the same starter, hold the year 0 cell reply for MA-A column 7, row 13. Advance a year, release it and open Tree. Light reads 0.452. Inspect the same cell again and it reads 0.451. At `modes/interactive.js:107–127` the page keeps and announces the old cell even when the annual revision changed. Retire outstanding cell reads on source changes, clear loading and discard obsolete refusals before applying their views.
3. **B2 still fails when a tree click closes Extend.** On the five-rack benchmark preset at 1920×1080, open Extend, wait for it to settle, reset the browser-kit counters and click a living tree on the map in MA-A. I measured two `renderAll` calls both with normal competition timing (MA-A-0001) and with 200 ms delay (MA-A-0002). No rack fetch occurred. `main.js:3494–3506` opens Tree, which draws immediately at `panels/work-plan.js:2003` on leaving Extend, then the selection draws again. Let the selection own that draw.

## Five original findings

1. **Fixed.** Scenario 2 retained slope, exposure and aspect after Crop, Z, Habitat on/off and Fell add/remove. The Rack reading also returned.
2. **Fixed.** The held review preview left Work plan open, eligibility false and one pending order. Removing the revision check reproduced the failure.
3. **Fixed.** The original 2820 stems/ha, Money On, racks A and B case returned HTTP 200, 111592 bytes compact, one attempt.
4. **Partly fixed.** Both original stands passed with candidates on and 200 ms delays, including the comparison with a fresh draw. Restoring a full candidate redraw failed the count. The Extend route above still exceeds one.
5. **Fixed.** Dropping the selected and unselected Crop instances separately failed the respective live ring assertions on Intel UHD 630.

## Checks and limits

- Release build with .NET 8.0.133 had zero warnings or errors. Frozen DLL digest matched. Core.Tests `--perf-p1` passed 7/7 including decoded parity, cutoff sweep, year 12 and dense custom history trimming. A 1000-byte test limit returned 503 on the built-in rack read. The harness flagged the expected budget diagnostics on stderr although the server exited zero.
- Chromium late-reply runs passed 46/46 for Scenario 2 including held replies and 27/27 for the starter draw checks. The extra probes above used browser interception and the page's own controls and modules. All review servers and browsers stopped.
- Paired three-sample server medians for five racks were 248 → 8 ms for three racks of data, 56 → 1 ms for selection and 45 → 26 ms for Crop. One fresh pair measured startup 328 → 408 ms, first page plus view 516 → 612 ms and years 5–6 about 290 → 320 ms. Area data hashes matched each year through six. HANDOFF states the server-wide QuickJit cost plainly. The slowdown varied from its estimate.
- Scope, trailers and the three edited tests checked. The stubs and source matcher follow the new drawing calls. I found no weakened assertion. **Coverage note** for lab `tests/perf-p1p2-20261226/late-replies.mjs:124–138` — the held rack test collects loaded IDs but checks only the plan revision. It cannot establish that the requested rack arrived.
- I did not repeat the full suites, both complete acceptance runs, Tab checks, every lens or tutorial, the 90-year sweep, natural 4 MiB overflow, damaged or older save and crash recovery, Unity or other platforms. No integration run.
