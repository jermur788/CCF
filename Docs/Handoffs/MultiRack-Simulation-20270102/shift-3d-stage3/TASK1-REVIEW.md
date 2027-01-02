# Task 1 review — brighter Irish daylight sky

Reviewed: base `c2d59b4f329233b9ba4b99a5d6f369e22287931b`, code `e492ac8e844b5764aa9b4c9eaa6cdaf719f9278d`, tip `8616e3b4dd8f6be50c52280919b7bad4e0567fed`.
Player `CCF-S1-20270102-L01-e492ac8-Linux-x64`; I recomputed the folder digest and it matches `b29c58dd…c409e3`.
Method: old and new players, each against its own real combined Stand Map server, with X11 mouse and keys at 1920x1080 and 1280x720.
Stands: fresh Year 0 Scenario 1, and Year 8 with a felled gap (Rack 1) and a closed pocket (Rack 2).
Evidence root: `~/ccf-scratch/shift-3d-20270102/review-task1/` (`a/` old player, `b/` new player, `logs/`).

| Requirement | Result | Evidence |
|---|---|---|
| Sky brighter, mild, pale blue and soft white through crowns | VERIFIED real path | `up.jpg`; `b/evidence/after-*/up-*.png` |
| Fail: still gloomy or stormy grey | VERIFIED absent, both sizes, all three stands | `up.jpg`, `m1080.jpg` |
| Sky luminance up in matched side views | VERIFIED: +32% to +37%, e.g. RGB 182,191,196 to 210,218,223 | `logs/sky.txt` |
| Sky not clipped, no glare | VERIFIED: sky peak 243; pixels at 254+ identical old and new in the 10 measured pairs | `logs/sky.txt`, `logs/m720.txt`, `logs/m1080.txt` |
| Fail: floor washes out | VERIFIED absent: near-floor gap/shade ratio changes −0.16% to −0.62% | `logs/m720.txt`, `logs/m1080.txt` |
| Far trees and haze meet the sky cleanly | VERIFIED: no band or seam; four headings at Year 8 plus four diagonals at 1080p | `evidence/m1.jpg`, `crop.jpg` |
| Stand edge, looking out, along and back | VERIFIED at the north edge, Year 0 and Year 8 | `m1080.jpg`, `b/evidence/after-*/edgeN-*.png` |
| No new flicker | VERIFIED for still views: brightness steady to 0.02 of 255; frame differences match the old player | `logs/before*.txt`, `logs/after*.txt` |
| Player.log exceptions | VERIFIED: 0 in 13 sessions, all exit 0 | `*/evidence/*/Player.log` |
| Exposure, sun, ambient, floor mapping unchanged | VERIFIED in the diff; floor measurements agree | git diff |
| Only permitted files changed | VERIFIED: 3 files in `Assets`, 1 handoff | git diff |
| EditMode 291/291, PlayMode 20/20 on the code SHA | Raw XML inspected, not repeated in full | `logs/sky1/*/results.xml` in the shift folder |
| RackDaylightTests | VERIFIED 3/3 in my own run | `logs/clean/` |
| Test fails when the sky is broken | VERIFIED: old cloud range overlaid for the test process only gives 1 failure (expected 0.76, was 0.3127) | `logs/mutant/` |
| Compile: 0 errors, 272 known warnings | Builder's audit output inspected, not repeated | `logs/task1-compiler.txt` in the shift folder |
| Other scenes get their look back | Restore test passes; NOT VERIFIED visually | `logs/clean/` |

## Findings

No blocking findings.

- Note 1 (Low): no automated test covers the new horizon blend or the blue-opening colours. The tests pin only the
  cloud range and haze colour. From code reading: removing the blend would not fail a test. The pictures cover it today.
- Note 2 (Low): the brighter haze makes distant trunks a little paler. The middle band of level views is 2% to 7% brighter.
  It reads as light mist. Near-floor contrast is unaffected.

## Limits of my run

- My straight-up and steep-down views did not share an exact camera angle between builds. I judged them by eye and left
  them out of every before/after number. The builder's +39% to +42% overhead figure was not independently re-measured.
- One edge capture in my first session showed an old frame, and one old-player edge series had a similar jump.
  Repeat captures in the new player were correct. I did not find the cause; slow nested-display rendering is a guess.
- The one-pixel turn test repeated frames, so it cannot settle shimmer while moving.
- Not tested: moving shimmer, normal desktop frame rate, Windows, the laptop, other edges, other scenes, full EditMode.

APPROVED
