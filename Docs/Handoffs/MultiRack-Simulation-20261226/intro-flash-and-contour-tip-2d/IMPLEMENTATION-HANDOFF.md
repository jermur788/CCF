# Introduction paintings and Scenario 2 contours

Local 2D task from `0a4bdcec9`. Integration and owner review remain with the coordinator.

Hidden pages exposed their pale backing while Chromium decoded each painting. The existing images now start decoding during startup. The two explanation pages, briefing and menu backdrop ask the browser to paint text and image together, including after cache eviction. Navigation, focus and loading-screen transitions are unchanged. Each painting counts once after decode, failure or a 10 s deadline. Missing art leaves a light heading area and dark ground behind the captions.

A full 2560×1440 RGBA decode is about 14 MiB. The three later images may use about 42 MiB earlier. No extra permanent pixel buffers are held. The browser manages eviction and may share the existing copies.

The Scenario 2 card suggests Overhead (T) or gaps between dense crowns and asks the player to trace part of a line. On the hillside, short stretches were visible through gaps and across a rack. Continue stayed in view at 1280×720.

## Evidence

- The original recorder found 27 pale frames over 18 affected transitions. Longest estimate was 117 ms in the matching capture window. One delayed briefing landed in the next window under memory pressure, where the recorder estimated 450 ms.
- After the Release UI build, run `node tests/intro-three-page/drive-intro-frames.mjs` with the usual Chromium and Playwright environment. The check fails on the base. The fix passed all 90 changes at 1280×720 and 1920×1080 with fast clicks, 500 ms pauses and 4× CPU slowdown. Test-only corner colours identify each captured page. The middle strip checks its actual painting.
- Also exercised a stalled request, a missing painting and invalid WebP bytes through keyboard navigation, replay and Ready. Existing stale wording and first-step checks are outside this change. Evidence folder is `playtest-2d-20261226-evidence/flash`. No Unity player was run.
