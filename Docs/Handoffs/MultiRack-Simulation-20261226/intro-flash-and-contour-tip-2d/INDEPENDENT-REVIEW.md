# Independent review: introduction flash and contour tip

Reviewed commit: `c71437de70b8304c7280e139982f5f4b1edf6169`. Base: `0a4bdcec999ef6e1133a1c5a9c79a2482d376b85`.

The flash is gone and pages still appear at once. The contour tip is true and easy to follow. No blocking findings. Paths below are inside `Tools/MultiRackSitkaP1Lab`.

## Findings

**Blocking:** none.

**Note 1: a start-up stall longer than 10 s loses all four paintings until the page is reloaded.** `src/Ui/multi/intro/intro.js:52-68`. The limit is a page timer, so it also runs out if the page itself is frozen, even when the files are ready. Reproduction: block the page's main thread for 10.5 s just after the painting requests start. The fix ends with no paintings and `introError=art`; the base shows all four. A 5 s block is harmless. In the same way, a painting that arrives at 12 s is never shown, but is on the base. The player sees the readable fallback and can continue, so this is cosmetic. A later improvement could let the limit finish the loading bar without cancelling the painting.

**Note 2: the new frame check does not protect each half of the fix separately.** `tests/intro-three-page/drive-intro-frames.mjs`. It fails on the base and with both halves removed. It passes with only the `image.decode()` call removed (`intro.js:49`), or with only the `decoding="sync"` hints removed, because either half was enough to prevent the flash in this check. This is not a false pass. The contract test guards the hints; nothing guards the `decode()` call alone.

**Note 3: occasional long pauses on a busy PC.** In 4 of the 11 recorded fix runs, some page changes took 0.2-1.3 s (slowed CPU: up to 0.63 and 1.31 s; normal speed: up to 0.34 and 0.24 s). The slowest on the base was 0.19 s. The PC was heavily loaded by another job. They did not return in 192 further timed clicks per version, so I put them down to load, but cannot prove it. The old page stayed on screen; there was no flash.

## Checks

**Frames.** Own recorder, 16 page changes per run: forward, back, Escape, replay and briefing. Slow, quick, 4x slowed CPU and clicking before the paintings were ready, at 1280x720 and 1920x1080.

| | Runs | Page changes | Pale frames | Other unmatched frames |
|---|---|---|---|---|
| Base | 11 | 176 | 47 | 4 |
| Fix | 11 | 176 | 0 | 2 |

The fix's two unmatched frames are the title before its own painting fades in, which the base also shows. Start-up and briefing to loading screen to Scenario 1 had no pale frame at either size.

**Click to painted** (browser event timing, base and fix alternating):

| | Clicks each | Base median / 90th percentile / max | Fix median / 90th percentile / max |
|---|---|---|---|
| 1280 | 48 | 48 / 80 / 208 ms | 48 / 88 / 208 ms |
| 1280, 4x slowed CPU | 72 | 56 / 72 / 216 ms | 56 / 96 / 216 ms |
| 1920 | 72 | 48 / 88 / 224 ms | 64 / 96 / 192 ms |

Longest main-thread block in these runs: 61, 93 and 65 ms on the base; 75, 94 and 63 ms on the fix.

**Start-up to "Ready"**, median, base then fix: 654 and 667 ms at 1280 (6 starts each), 493 and 516 ms at 1920 (6 each), 1258 and 1332 ms with a slowed CPU (4 each). Individual starts varied far more than these differences. The first page was usable at a similar time.

**Failures.** Missing, corrupt, cut-short, aborted, 3 s late and 12 s late, applied to all four paintings: 6/6 reached Ready and entered Scenario 1, with no page errors. Text was readable on the fallback, and the title and Starting Menu looked right. The base's fallback captions were pale on pale, so this is better than before.

**Finished screens.** Title, both pages, menu and briefing: identical to the base at 1920; at 1280 at most 8 pixels differed slightly. The loading screen was compared by brightness only.

**Lesson.** On the real hillside, crowns hide most lines in both views. Short stretches show through gaps and across the racks, more clearly in Overhead. The order works for a beginner: turn on, change view, trace, inspect. The card fits without scrolling and Continue is visible at 1280x720 in all 4 states. No other text disagrees.

**Tests and scope.** New frame check: 6/6 configurations pass on the fix, 0/6 on the base, 0/6 with both halves removed. The changed contract assertion is honest: it still requires all four paintings and names the expected hint for each. Only the seven expected files changed. No names, handles or host paths; the commit has its Executed-By trailer. Release build: 0 warnings, 0 errors.

## Not tested

Windows, the desktop app window, a real slow PC, a visible (non-headless) browser, the 3D walk screen, and the lesson card at 1920. The suites already reported as passing on this commit were not repeated.

APPROVED
