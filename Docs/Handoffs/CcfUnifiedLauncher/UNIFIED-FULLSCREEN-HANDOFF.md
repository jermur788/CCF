# Launcher: straight into the simulator, fullscreen, observe-only walks

Built locally, reviewed once and repaired. Ready for a check of the repair. Nothing was pushed, merged or packaged.

- Branch `feat/ccf-unified-launcher-unified-fullscreen-20261217`
- Base `3e21549c69e2981cefd28b75fbbf6c772e3b0b15`
- Code commit `86c4c366dbc61867914d26a61f6effabcc4f6a05`. It changes only `Desktop/Home.xaml.cs` from the first reviewed code, `953c27a8a27101ade14ddaa4bd972523ce2db84f`. Later commits change only this file.

## What the player sees

- `CCFSimulator.exe` opens straight into the simulator and covers the whole monitor. The two-button chooser, the standalone 3D walk, the Back bar and Alt+Home are gone.
- F11 switches between fullscreen and a normal window, including while a page dialog is open, on the message screen and during startup. Holding the key switches once. The window's size, position and maximised state survive the round trip.
- Alt+F4 asks first if a map or walk is open, then closes everything.
- One plain screen shows "Opening the woodland map…" during startup. If something fails it shows the reason and a focused **Reopen the map** button. It has no 3D button. A page that never finishes loading fails after 90 seconds.
- After a 3D walk the launcher returns as it was: fullscreen, or a window with the same bounds, even if it was minimised or switched with F11 meanwhile.

## Walk message

`{ type: 'ccf-walk-rack-3d', bridgeUrl, rackIndex, observeOnly?, walkKind? }`

| Field | Effect |
|---|---|
| `bridgeUrl`, `rackIndex` | Checked as strictly as before. Always `--ccf-bridge-url=<url> --ccf-bridge-rack=<n>` |
| `observeOnly` | Adds `--observe-only` unless the value is exactly `false`. Missing or malformed means observe-only |
| `walkKind` | Exactly `"intro"` or `"rack"` adds `--ccf-walk-kind=intro` or `--ccf-walk-kind=rack`. Anything else adds nothing, and the walk still starts |

Any other field, or a repeated one, rejects the whole message. No page text reaches the command line. Old three-field messages still work.

## Repair after the first review

1. **F11 during a walk.** The launcher used to keep the last mode used during the walk. It now remembers fullscreen, window or maximised when the walk starts, and restores that when the player exits for any reason. A refused request or a walk that never starts changes nothing. A window moved by hand during the walk keeps its new place.
2. **Keyboard after a message box.** If the map failed behind the close prompt, the walk notice or the settings notice, closing that box left the keyboard on the window and Enter did nothing. Focus now goes to **Reopen the map**, or to the page if the map is open.
3. **Player closing behind a message box.** The launcher took the keyboard from the open box, so it ignored keys until clicked. The box now keeps it.

Evidence from the repair commit, same PC and method as below:

| Check | Observed |
|---|---|
| Before the repair | All three problems reproduced with real keys, the first in both directions |
| Release builds and tests | Desktop and Tests: 0 warnings, 0 errors. 139 checks passed on Windows, the Linux-only remainder was skipped |
| Walk returns | 18 walks from fullscreen, a window and a maximised window: plain, one F11, minimised, F11 then minimised, Win+Down, and two killed players. Each restored the same mode and bounds, unlocked the rack and focused the page, and F11 still worked |
| Unchanged mode | The window's position and borders never changed while the player closed |
| Busy and missing player | Window unchanged, and a busy request did not replace the remembered mode |
| Server lost during a walk, after F11 | Mode restored from all three starting modes, one of them minimised, with the reopen button focused. A map reopened before the player closed was left alone |
| Message boxes | Focus correct after the close prompt, walk notice and settings notice |
| F11, Win+Down, Alt+F4 | Round trips kept their bounds. Alt+F4 with a walk open exited cleanly with nothing left running |
| `smoke.ps1` | Passed for kill and for close: 10 descendants each, none left |

Two things to know:

- The close prompt is a standard Windows Yes/No box, which ignores Escape. Enter or Alt+N chooses No. The review's Escape step left it open, and the next Enter closed it.
- If the player crashes while the close prompt is open, a second notice appears on top. After that notice closes, the prompt ignores keys until clicked. The earlier build does the same, and this repair leaves it alone.

## Carried over from `953c27a8`: Windows 11, one 1920x1080 display at 150% (1280x720 in layout units)

Everything in this section was observed on the earlier commit. The real player, the walk message variants, the Stage 1 card and the full failure script were not rerun after the repair.

The app was the assembled B08 copy with that commit's `CCFSimulator.exe` and `Browser`. A small stand-in `CCF.exe` recorded the command lines, except where the real player is named. Keys and clicks were real input.

| Check | Observed |
|---|---|
| Release builds | Desktop and Tests: 0 warnings, 0 errors |
| Tests on Windows | 139 message, argument and address checks passed. The Linux-only remainder printed a skip warning |
| Launch | Window 0,0 to 1920,1080, equal to the monitor. No title bar, taskbar, chooser or Back bar |
| Stage 1, Step 2 | No scrollbar. Card content 498, room 498. See the first judgement call |
| F11 | Two round trips with page focus, the same bounds each time. Also from a maximised window, with a page dialog open, on the message screen, during startup and after a walk. Win+Down from fullscreen gives a normal bordered window |
| Walk This Rack in 3D | The real button gave `--ccf-bridge-url=… --ccf-bridge-rack=0 --observe-only` |
| Variants | Sent from the real page by script: intro, rack, `observeOnly` true, false and absent, and a bad kind each gave the exact expected arguments. An extra field started nothing |
| Return | Fullscreen and windowed bounds restored, also from minimised. Closing and killing the player both unlocked the rack, and another walk started after each |
| Notices | Busy, missing player, broken player and unexpected exit all appeared over fullscreen |
| Real B08 player | One walk: "Rack 1 • View only" on screen, page showed "Walking Rack 1", clean return to fullscreen |
| Alt+F4 | Launcher, server, browser and the player with its child all ended. WebView2's own helpers sometimes took up to about 3 seconds |
| Failures | Server killed, browser killed, page process killed, server lost during a walk, WebView2 missing, server file missing, refusing, crashing or silent server, and a stalled page: each gave a message and a focused button. Reopening worked after the server, browser and page losses |
| `smoke.ps1` | Passed for kill and for close: 10 descendants each, none left. It failed, as it should, with the kill-on-close job disabled and with a server that refuses to start. Those two trials used commit `de0b2d3d`'s code, where `smoke.ps1` is the same |

The last full run of the failure script had two failed lines out of 38, both from one case: the server dying while the page loads. The launcher first said the map had closed and could be reconnected, because the lost connection was noticed before the process exit. My script expected the "unsaved progress was lost" message. The message and button were still there. Six targeted repeats all gave the expected message, and the retry started a new server.

## Judgement calls

1. **Tutorial scrollbar.** Full height alone did not remove it. Windows text size is 110% on the test PC, which left the page 655 pixels high instead of 720. At a true 720 the card was still one pixel short. The launcher now allows for Windows text size and reserves 1296x729 instead of 1280x720, about 1% smaller, only where the screen is too small for full scale. Other tutorial steps were not measured, so long ones may still scroll. The lasting fix is in the page's CSS.
2. If tutorial settings can't be saved, the launcher now says so once in a message box. It used to appear on the chooser.
3. The windowed size is now 1120x640 rather than 1120x680, so it fits above the taskbar on a 1280x720 screen.

## Packaging and smoke test

- `package.sh` had a personal folder as its default seed location. That default is gone. If `.p0ref` is absent, `P0_SEED` must be set, or the script stops with a clear message before changing anything.
- `smoke.ps1` now needs a map server that runs on Windows. It used to prove process cleanup even when the server refused to start, by using the standalone walk. That guarantee is dropped: such a build now fails the smoke test. It posts the walk request from the real page through a debugging port that only the script opens.

## Not tested

- The full Linux test suite, including player lifecycle and cancel checks changed here. Those changes compile but have not run.
- `package.sh` beyond its missing-seed check.
- More than one monitor, mixed scaling, and scaling or text size other than this PC's.
- Starting a walk from a custom woodland. The launcher treats it the same, but nobody has clicked it here.
- A settings file that is really read-only. The message itself was seen by holding the file open.
- This repository's own map server, which still refuses to start on Windows.

## Still needed elsewhere

- **Page:** send `observeOnly` and `walkKind`, and offer the walk right after the Scenario 1 briefing. The B08 page sends neither field.
- **Unity:** read `--ccf-walk-kind`. The B08 player has `observe-only` but not the walk kind.
