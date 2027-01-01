# Independent review: Unity loading screen match

- Commit reviewed: `d7f817e8199acbc26d2c869c7eefb59caadf557e`, against base `93c1ca21118e548f8d69d3fa3863a2b3de8db7fb`.
- Player tested: `CCF-S1-20270101-L01-8fb51f3`, built from `8fb51f3521be471777fd9e2f509c94dff21d82f9`. Only `HANDOFF.md` differs between that commit and the one reviewed.
- Builder evidence is under `~/ccf-scratch/loading-fix-20270101-evidence/` (**B/** below). Review evidence is under `~/ccf-scratch/lfrev/ev/` (**R/** below).

"Displayed" below means the picture put out by the KWin compositor on a private desktop. It is not a video of the physical monitor. See "Not tested".

## Goals

| Goal | Result | Evidence |
| --- | --- | --- |
| 1. Matches the dark browser artwork at 1920x1080 full-screen and 1280x720 | VERIFIED | `R/rv1080-title.png`, `R/rv720-title.png`, `B/01-…-1080p.png`, `B/02-…-720p.png`, tone table below |
| 2. Title held until the woodland is ready, with no black or sky | VERIFIED in the compositor output. Physical monitor not recorded on video | `R/rv1080-1-rack/mine.png`, `R/rv720-1-observe/mine.png`, `R/raw-vs-displayed.png` |
| 3. "Opening the woodland in 3D…", with no quote in Unity | VERIFIED | `R/rv1080-title.png`. No "Loading the woodland" text remains under Assets |
| 4. No "Marks unavailable" or unfinished HUD flash, and the real warning still works | VERIFIED | `R/rv1080-first-walk.png`, `R/rv720-first-walk.png`, `R/part3/rack2.png` |

## Automatic fail conditions

| Condition | Result | Evidence |
| --- | --- | --- |
| Washout, haze or sky flash in a live load, 1080p full-screen | VERIFIED absent from displayed output | `R/rv1080-1-rack/`: 561 samples, longest gap 36 ms |
| The same at 720p | VERIFIED absent from displayed output | `R/rv720-1-observe/`: 476 samples, longest gap 61 ms. Also `R/gpair1-1-rack/` and `R/gpair2-1-rack/` |
| Old wording | VERIFIED absent | `R/rv1080-title.png`, `R/rv720-title.png` |
| "Marks unavailable" flash | VERIFIED absent from the first woodland image onward | `R/rv1080-first-walk.png`, `R/rv720-first-walk.png` |
| Side-by-side proof at both sizes | VERIFIED present and viewed | `B/01-…-1080p.png`, `B/02-…-720p.png`; `B/03-…-1080p.png` also viewed |
| Compile error or new warning | VERIFIED absent from the builder's logs, not recompiled here | `B/logs/final-compile.txt`. The 272 normalised warning lines match the base file exactly |
| Player.log exception | VERIFIED absent from every successful load in this review | `R/*/Player.log`. The forced-failure runs log the intended `CCF_BRIDGE_STOP` line with an exception type name |
| Files outside permission | VERIFIED none | Five files under Assets, one image under Assets and the handoff. No `.meta`, ProjectSettings, Tools, tutorial prose or reference stand change |

## Tone, measured again

Mean red/green/blue over matching regions, from this review's own live loads against the browser captures in **B/**.

| Region | Browser 1080p | Unity 1080p | Browser 720p | Unity 720p |
| --- | --- | --- | --- | --- |
| Sky | 195.6 / 201.3 / 194.8 | 195.3 / 201.1 / 194.6 | 195.6 / 201.3 / 194.7 | 195.3 / 201.1 / 194.6 |
| Dark wood | 23.7 / 31.7 / 20.7 | 24.0 / 31.9 / 21.0 | 23.7 / 31.7 / 20.7 | 24.1 / 32.0 / 21.1 |
| Right canopy | 34.0 / 39.1 / 18.1 | 34.3 / 39.4 / 18.8 | 33.6 / 38.7 / 17.7 | 34.5 / 39.6 / 19.0 |
| Road | 100.1 / 91.7 / 64.0 | 99.9 / 91.5 / 64.1 | 99.6 / 91.1 / 63.5 | 100.1 / 91.7 / 64.2 |
| Ferns | 47.9 / 53.2 / 27.8 | 48.3 / 53.6 / 28.5 | 47.5 / 52.8 / 27.4 | 48.6 / 53.8 / 28.8 |

The largest difference is 1.4 levels out of 255. Brightness at the 1st, 50th and 99th percentiles is 13, 50 and 239 in both pictures at both sizes. There is no lifted black level and no lost contrast.

## Are the black and sky frames real?

The claim that they never reached the displayed output is supported, and by better evidence than the handoff offers.

1. Two gap-checked recorders ran on the same player and the same clock, one reading the raw X11 buffer and one reading the compositor output. In `R/gpair1-1-rack` the raw read was black for about 102 ms and sky for about 157 ms. In `R/gpair2-1-rack` it was black for about 37 ms and sky for about 111 ms. The compositor output showed the title throughout both. `R/raw-vs-displayed.png` shows matching moments, raw on the left and displayed on the right.
2. As a control, a test window really did flash black for 20, 35, 50, 75, 100 and 150 ms. The compositor recorder caught all six (`R/control/g`). It would have seen flashes as long as those in the raw reads.
3. The 1080p full-screen run uses an ordinary full-screen X11 window under KWin, as the owner's desktop does. Its displayed output was also clean.

The second paired run has one 227 ms gap about 0.7 s before its first raw black frame. It does not overlap either raw event. Neither of the two main loads has a gap over 61 ms.

## Other behaviour checked

- **Enter and left click while loading:** three rounds were sent during a guided load. The first objective card was still waiting for Enter when the walk opened (`R/keys.png`). `PrepareHud` reads no input.
- **Observe walk:** opens with a populated HUD and no spray controls.
- **Pause, resume and tablet:** the HUD hides behind the pause card, returns on resume, and the tablet opens above the walk (`R/pause2/`). Settings uses the same card and hide path and was read in code only.
- **Bridge unreachable, and lost while loading:** both show "Return to Stand Map" with an Exit button and no HUD on top. The button itself was not clicked (`R/dead/notice.png`, `R/cut2/notice.png`).
- **Partly loaded rack:** with Rack 2's map data withheld, walking from Rack 1 into Rack 2 shows "Marks unavailable · Rack not fully loaded" (`R/part3/rack2.png`). The rack a walk opens in is always built from its full snapshot, so the code has no route to open in a partial one.
- **Non-bridge opening:** the builder's recording and the code were checked. The fade is unchanged, and the moved style resets happen in the same frame as before.
- **New tests:** the saved failing runs fail on the intended assertions: old picture digest, HUD visible before it has data, and HUD above the title. The final results are 277/277 and 20/20.

## Findings

No blocking findings.

1. **Note: the handoff's paired recordings have blind spots.** To reproduce, list the packet times of any `present.mkv` under `B/paired-*` or `B/pairedhi-*`. Gaps of 0.4 to 0.8 s appear. The same recorder caught only one of the six control flashes (`R/control/present.mkv`). Those files should not be called the stronger evidence. The `final*` captures use the better recorder, and the paired runs in this review close the gap.
2. **Note: the connection-failure card sits on a dimmed sky.** To reproduce, start the player with a bridge address that does not answer. This code is unchanged from the base and only appears when loading fails. It could hold the title picture instead in a later pass.
3. **Note: no automated test covers the whole handoff.** The tests check the HUD and the title separately, but none runs the real opening routine from title to walk. A later reordering there would rely on a recording to be noticed.
4. **Note: the picture test pins an exact file digest.** Any deliberate re-export of the artwork will fail it until the digest is updated. It proves identity, not appearance.

## Not tested

- No video was obtained from the physical monitor. Two full-screen launches were made on the owner's desktop and both loaded and closed normally, but the desktop screen recorder produced no file. The builder has stills only there. A flash created after the compositor, in the graphics driver or monitor, is therefore not ruled out.
- A flash shorter than the sampling interval, about 22 ms, could be missed in any single run. None appeared in any successful load recorded here.
- Losing the bridge in the few frames between HUD preparation and the walk opening was read in code, not forced.
- Unity was not opened. The compile and test results come from the builder's logs.
- The full browser-to-walk tutorial route, Windows, other resolutions, audio, saving and performance were not tested.

APPROVED
