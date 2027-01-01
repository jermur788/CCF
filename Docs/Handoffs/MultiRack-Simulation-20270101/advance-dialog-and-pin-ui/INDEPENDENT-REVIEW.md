# Independent review: Advance Year choices and Survey pin

- **Commit:** `255a9d34466252ffc792f5a1fc9dff940cec26c2`
- **Base:** `6c739f8ac7bdc38f7e378686fa7100d64cabdffe` (`origin/integration/2d-sim`)
- **Method:** own build (0 warnings, 0 errors), real clicks and keys in headless Chromium with ANGLE GL and visible scrollbars. No Unity.
- **Screenshots:** `~/ccf-scratch/pin-ui-20270101-evidence/review/` unless marked "builder", which means the folder above it.

## Sign-off

| # | Requirement | Result |
|---|---|---|
| 1 | Skip choices and the Pin button are on the latest base with the bottom-bar Inspect Cell | VERIFIED (`guided-cell-read-1280x720.png`, `skip-dialog-money-1280x720.png`) |
| 2 | Survey pin matches the approved art. The live SVG shapes, colours and tip (16, 27) equal `assets/pin.svg` | VERIFIED (`pin-closeup-hillside-1280x720.png`, builder `live-left-approved-right.png`) |
| 3 | Needle tip sits on the inspected cell, tilted and overhead, and stays with it through zoom, pan, rack switch and resize. Clicking the tip picks the same cell on flat and sloping ground. Builder's driver: nine errors, all below 0.6 px | VERIFIED (`pin-tilted-hillside-1280x720.png`, `pin-overhead-builder-1920x1080.png`) |
| 4 | Pin never catches clicks. Pin, move, both Clear pin buttons and keyboard work. Gone after Clear, reload, load and a new woodland | VERIFIED (`guided-pinned-1920x1080.png`) |
| 5 | No temporary ring marker left. Its shape and CSS are gone. See N1 for one leftover colour | VERIFIED (`hillside-regeneration-nopanel-1280x720.png`) |
| 6 | Pin data for a 3D walk is unchanged from `501258bd2` (walk code, server code and point calculation identical; the real server echoed it) | VERIFIED (no screenshot: code comparison and request check) |
| 7 | Bottom bar at 1280×720: zero overlap or clipping. Scenario 1 (14 states), Scenario 2 (31), Builder (19) | VERIFIED (`hillside-regeneration-overlays-1280x720.png`, `guided-alert-1280x720.png`) |
| 8 | Bottom bar at 1920×1080: same states, zero overlap or clipping | VERIFIED (`hillside-alert-overlays-1920x1080.png`) |
| 9 | Every Overlays control can be reached, with a visible scrollbar at 720p, including background and opacity, and with an alert showing | VERIFIED (`hillside-overlays-scrolled-1280x720.png`, `stage3-overlays-head-1280x720.png`) |
| 10 | Crop and Habitat rings show with a ring at least 75% clear, with a pin too. Moved labels cover no control. Idle for 2 s with a pin: no draws, no page changes | VERIFIED (`1280x720-builder-habitat-pinned.png`, `rings-pin-hillside-1280x720.png`) |
| 11 | Advance Year, Skip to Review and cycle skips: all choices, 61-order mixed plan, second confirmation and Esc fit both sizes | VERIFIED (`layout/mixed-skip-review-1280x720.png`, `layout/mixed-skip-cycles-3-1920x1080.png`) |
| 12 | Exactly one discard on click, double click and held Enter. Never a skip after a refused, aborted, unreadable or HTTP 500 reply. The player is told, on screen and in the live announcement | VERIFIED (`discard-unreadable-1280x720.png`) |
| 13 | Year and cash correct. Discard leaves €12,000. Carrying out charges once before one skip (Year 2 to 6, €7,073.53 unchanged by the skip) | VERIFIED (`after-skip-1280x720.png`, `advance-carryout-1280x720.png`) |
| 14 | One `discardForSkip`. No dead rail or per-order discard code left | VERIFIED (no screenshot: code search) |
| 15 | Scenario 1 tutorial wording unchanged. Its lesson files are identical to the base. The runner change only moves a highlight | VERIFIED (no screenshot: diff) |
| 16 | Zero console and page errors in normal play. Only my deliberate aborted and HTTP 500 replies logged browser errors | VERIFIED (no screenshot: logs) |
| 17 | Tests can fail. Scratch copies with a 3 px pin offset, a bar overlap and an ignored discard each failed their driver. Edited older tests check the new layout at equal or greater strength | VERIFIED (no screenshot: exit codes) |
| 18 | Scope: only the simulator page, its tests and two handoff notes. `Executed-By` on every commit. No names or absolute host paths added | VERIFIED (no screenshot: diff) |
| 19 | Builder's 37 screenshots: each opened, correct size and content, still true. 36 are at the named size. `live-left-approved-right.png` is a 1080×540 comparison. They predate the discard merge, which did not change these views | VERIFIED |

Nothing is MISSING.

## Findings

No blocking findings. Notes only:

- **N1. Old cyan remains on one label.** "Clear pin" in the bottom bar still uses `#6ff0ff`, the exact colour of the removed ring (`multi.css`, `#map-clear-pin`). It is readable and is not a marker, so the fail condition is not met. The Survey pin is cream and butter, so the owner may want the label to match. One-line change.
- **N2. 1024×768, Scenario 2.** The compass pad covers the right end of the lens bar, hiding Map Key and the middle of Overlays. With a pin set it also covers the bar's Clear pin. The base already hid Map Key there, plus crown opacity, Overhead and Contours, which are now clear. Overlays is newly affected. The panel's Clear pin still works. Outside the two required sizes.
- **N3. Held Enter on Discard.** The repeat presses Cancel on the second confirmation. The orders are discarded as chosen, no year is skipped and the alert says so. Safe.
- **N4. Skip buttons say "then advance"** in the skip dialogs, where the next step is a separate skip confirmation. The note above them explains this.
- **N5. Stage 3 Overlays is short at 720p:** 208 px, against 228 px on the base. Everything is reachable by scrolling. Measured by applying the Stage 3 layout to an earlier card.

### Tutorial wording

Frozen Scenario 1 cards that still say "Select Tree" although the button is gone (owner's freeze, not a fault):

1. `look-around`, map version: "Select Tree shows each tree's details in the Tree panel."
2. `follow-up`, map version: "Use Overhead (O) and Select Tree."

Changed elsewhere, and true for this UI:

- Scenario 2 "Contours & Ground Cells": Inspect Cell is "beside the lens bar", and "on the left" is removed.
- Scenario 2 "Choose a First Crop Tree": "If a tool is on, press Esc. Click a living tree…"
- Controls lesson, lenses and tools: Inspect Cell beside the lens bar, Plant and Spot Clear above it, click again or Esc to leave.

## In this build

- Inspect Cell in the bottom bar with the Sharp pointer icon and cursor
- Survey pin on the map, with Pin and Clear pin
- Work Plan choices before Skip to Review and cycle skips, using one discard request
- Overlays, alerts and candidate labels that keep clear of the controls

## Not in this build

- Anything in Unity that shows the pin
- The four-card "Select Tree" rewording, walk planting and rack HUD figures
- A clean four-lens bar at 1024×768

## Unverified

- A real 3D walk, the Windows desktop app and a physical mouse pointer (headless captures omit it)
- High-DPI screens and browsers other than Chromium
- The full suite. I re-ran the pin, layout, Builder bar, all seven skip and three candidate-ring jobs (the ring jobs at 1280×720 only), and relied on the recorded logs for the rest

APPROVED
