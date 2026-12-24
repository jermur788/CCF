# Scenario 1 · Continue, Stage 4 and Inspect Cell

Local branch `fix/multi-2d-s1-continue-card-inspect-20261224` starts at `8a9a71c54f5106ed133e621b4aa2837afc771690`. Final code and tests are at `46bd262e48efa9be8146a1a74eb27b75362b7741`. No push, merge, package or Unity run.

## Repair round

- **B-1.** On the reviewed build, one failed woodland read left Continue waiting forever and Load did nothing. Both buttons now use the existing re-read when the woodland is missing and no read is running. Read errors now offer a retry. If a read never returns, the menu stays usable and suggests reloading the page.
- **B-2 and N-3.** A 13-second check used to start over with every retry. After ten seconds the menu stops waiting but the check continues. A retry joins the check. A late reply clears the message. Opening the list still requires a pending press. A failed check can be retried immediately. After a minute, an explicit retry aborts and replaces an unanswered check. The list says “Checking saved woodlands…” while it refreshes.
- **N-1, announcement only.** During inspection the Stage 4 pause is announced first so the survey introduction can follow. The other survey and lesson rules are unchanged.

I tried 40 copies of a real Year 48 save in Chromium at 1920×1080 without intercepting requests or changing the clock. I pressed Continue at 0.8 seconds and retried at 10.9 seconds. The original check finished at 18.1 seconds. The list showed the checking message during its own 14.1-second refresh, then all 40 Load buttons. Loading the last file showed Year 48 and Stage 5 step 3 of 6.

## Player checks

- Stage 4 ignores the unchosen startup woodland. Continue followed by a successful Scenario 1 load can restore an already paused step. A real earlier save still pauses and announces the required year. A menu save at Year 12, server restart and reload restored [Stage 4 Step 2](stage4.png) at both sizes.
- [Inspect Cell](inspect-cell.png) keeps the rail fill and gold ring. At both sizes in four themes, minimum text and line-icon contrast was 10.97:1 unpressed and 9.73:1 pressed. The Plant and Spot Clear pictures have their own backgrounds. Their minimum internal contrast was 5.32:1 using the 95th and 5th percentiles of opaque pixel luminance at display size. Button bounds stayed fixed.

## Verification

.NET 8.0.134 and Linux Chromium with ANGLE GL, ephemeral loopback servers and disposable saves. Each Release build had zero warnings and errors. Each graph passed with 55 modules.

| Checks | Base 8a9a71c5 | Reviewed ba5f7262 | Repair 46bd262e |
|---|---:|---:|---:|
| Node suites requested | 11/11 | 11/11 | 11/11 |
| Builder parity | 21/21 | 21/21 | 21/21 |
| Multi-area smoke | 385/385 | 385/385 | 385/385 |
| Save continuity | 166/166 | 166/166 | 166/166 |
| Final behaviour | 106/106 | 106/106 | 106/106 |
| Playtest R3 | 86/86 | 86/86 | 86/86 |
| Map welcome | 140/140 | 140/140 | 140/140 |
| Chromium regression | 22/70 | 70/70 | 102/102 |

Node counts on each build were 25 five-stage groups, 51 planting assertions, 19 Chapter 3 groups, 8 ladder, 4 tidy, 25 December fixes, one Chapter 1–2 contract suite covering 2.1–2.6, 11 Stage 1 polish, 4 map welcome, 6 final behaviour and 26 theme checks. These suites were unchanged.

The driver uses real saves and seeded lesson preferences at 1920×1080 and 1280×720. The original cases include 1, 10 and 20 saves at five press times, cancellation, reloads, stages 3–5 and free play. On the base, 16 presses opened the wrong woodland. The other failures were 22 missing wait indications, six missing Stage 4 cards, two premature Stage 4 announcements and two translucent tool fills.

The repair adds 32 cases and updates the two tests for a check that never answers. On the reviewed build, only the two stale-response cases passed out of those 34. Removing the guard against a superseded reply from the repaired script in memory made both fail. The tests hold replies and advance the browser clock to exercise time limits.

An earlier base run passed 20/70 because two more clicks lost the race. At `d993a044f` the probe expected SVG strokes for PNGs. I stopped that run, corrected the probe and reran all gates. The desktop host and 3D walk were simulated where needed. No Windows or screen-reader session. The driver checked the live region.
