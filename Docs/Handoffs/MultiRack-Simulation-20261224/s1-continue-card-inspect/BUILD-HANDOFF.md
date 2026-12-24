# Scenario 1 · Continue, Stage 4 and Inspect Cell

Local feature branch `fix/multi-2d-s1-continue-card-inspect-20261224` starts at `8a9a71c54f5106ed133e621b4aa2837afc771690`. Final code and tests are at `ba5f7262ad50118e61360efbb8b4a9df78fa55de`. Ready for independent review. No push, merge, package or Unity run.

## Player checks

- Continue waits for the woodland and usable saves. One press shows and announces the check. Another choice cancels the press. After ten seconds or a failed check the menu offers a retry. A confirmed empty list still leads to Start and the briefing.
- Stage 4 ignores the unchosen startup woodland. Continue followed by a successful Scenario 1 load can restore an already paused step. A real earlier save still pauses and announces the required year. A menu save at Year 12, server restart and reload restored [Stage 4 Step 2](stage4.png) at both sizes.
- [Inspect Cell](inspect-cell.png) keeps the rail fill and gold ring. At both sizes in four themes, minimum text and line-icon contrast was 10.97:1 unpressed and 9.73:1 pressed. The Plant and Spot Clear pictures have their own backgrounds. Their minimum internal contrast was 5.32:1 using the 95th and 5th percentiles of opaque pixel luminance at display size. Button bounds stayed fixed.

## Verification

.NET 8.0.134 and Linux Chromium with ANGLE GL, ephemeral loopback servers and disposable saves. Both builds had zero warnings and errors. Both module graphs passed with 55 modules.

| Checks | Base | Final code |
|---|---:|---:|
| Node suites requested | 11/11 | 11/11 |
| Builder parity | 21/21 | 21/21 |
| Multi-area smoke | 385/385 | 385/385 |
| Save continuity | 166/166 | 166/166 |
| Final behaviour | 106/106 | 106/106 |
| Playtest R3 | 86/86 | 86/86 |
| Map welcome | 140/140 | 140/140 |
| New Chromium regression | 22/70 | 70/70 |

Node counts on each build were 25 five-stage groups, 51 planting assertions, 19 Chapter 3 groups, 8 ladder, 4 tidy, 25 December fixes, one Chapter 1–2 contract suite covering 2.1–2.6, 11 Stage 1 polish, 4 map welcome, 6 final behaviour and 26 theme checks. No existing assertions changed.

The new driver uses real woodland files and seeded lesson preferences. It exercises 1, 10 and 20 saves at five press times, controlled reply delays and failures, cancellation, reloads, stages 3–5 and free play at 1920×1080 and 1280×720. On the base, 16 presses opened the wrong woodland with 10 or 20 saves. The other failures were 22 missing wait indications, six missing Stage 4 cards, two premature Stage 4 announcements and two translucent tool fills. The final run passed 35 cases per size.

An earlier driver on the base passed 20/70 as two more clicks lost the race. At `d993a044f` the probe expected SVG strokes where Chromium loaded PNGs. This test error was separate from the base's translucent fill. I stopped the superseded run, including a final-behaviour browser mid-test, and reran all gates after correcting the measurement. The desktop host and 3D walk were simulated where needed. No Windows or screen-reader session. The driver checked the live region.
