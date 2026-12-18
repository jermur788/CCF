# Combined Windows preview: build and native test · 16 December 2026

**Status:** combined on a staging branch and tested on one Windows laptop. Not merged into `integration/2d-sim` or `main`, no pull request, not owner-accepted.

## What was combined

Branch `stage/ccf-unified-windows-preview-20261216`:

- `origin/integration/2d-sim` at `7b398c97b344f7810d70dbb543a5dafb56831107`, fetched live and unchanged since the file-support work began
- `feat/multi-2d-windows-file-support-20261216` at `9611878cb7fab107264fa8a57fec8276e68958af`, reviewed and approved
- `feat/ccf-unified-windows-launcher-20261216` at `23da02214da56efc5811097da5a9a9d7f484e439`, reviewed and approved

After the build, the integration branch moved to `93706cd53c87ca92263ccd4f9dbea2d29a33f069`. Those two commits change documents only and were then brought in, so the tested zip still matches the latest 2D code.

There were no conflicts. `Tools/MultiRackSitkaP1Lab` is identical to the approved file-support branch. The launcher matches its approved branch except for `README.txt`, which no longer says that management cannot run on Windows. The combination had no separate independent review.

## Build

- `CCFSimulator.zip`, SHA-256 `ce466a5dff72724d9512a565af748f9a440a39805b7b5bc083c8ee50802900ac`, about 184 MB. Not stored in Git. Built from source tree `a062be7051fc36592e8aacf09d284fc39a5db7f6`.
- `package.sh` succeeded with warnings treated as errors. `test.sh`: 71 of 71 launcher checks passed on Linux.
- Core and save tests were not repeated, because that code is identical to the approved and tested branch.
- `UnityPlayer` is empty until Device 1 supplies the 3D build.

## Native Windows test

Windows 11 laptop, under 4 GB of memory. Run by a separate Claude Opus 5.5 test thread (requested route). The real launcher and its WebView2 page were driven from PowerShell through a temporary local debugging port, with a second run without that port.

| Check | Result |
|---|---|
| Start-up | Pass. Window in 3.7 s on the first start. No console. Title page 13.5 s after Manage, and the woodland 12.7 s after starting the tutorial. |
| Map | Pass. Trees, ground, icons and fonts show. WebGL 2 on AMD Vega 6. No errors or failed requests found. |
| Marking and Work Plan | Pass. Three trees marked on the map, one removed and added again, then approved and felled. Living trees went from 126 and 126 to 124 and 125. Year 0 moved to year 1. |
| Save and load | Pass. "Saved and durably committed to disk." Loading brought back the year, counts, pending order and total tree diameters. |
| Back and Alt+Home | Pass. The map stayed open with its unsaved change. |
| Restart | Pass. The save was listed and loaded with the same state. |
| Normal close | Pass. Nothing left after 1.0 s, or 2.0 s in the run without the port. |
| Launcher killed | Pass. Server and WebView2 processes gone within 0.4 s. |
| `smoke.ps1` | Pass. Kill and close, zero processes left. |

Without the debugging port, the map was confirmed by screenshot and the server listened on 127.0.0.1 only. Errors inside the page were not recorded in that run.

## Observations, not repaired

1. Panning ran at about 14 frames per second on this laptop, and faster scripted input froze the page for up to 1.5 s. The test tool affects both figures. A person needs to try it with a real mouse.
2. Saved games: the "Replace the existing slot" tick box is oversized and its label is squeezed.
3. The "Added 1 tree …" message is cut off.
4. The approve button reads "0 trees felled · 3 orders" beside "3 trees marked to fell".
5. The "1 pending order" notice covers the top of the woodland after a load.
6. The page has no way to delete a save. Save names accept only lowercase letters, digits and hyphens.

## Not tested

The 3D walk, the SmartScreen warning on a normal download, a physical mouse and keyboard, the rest of the tutorial, the Woodland Builder, larger woodlands, pruning, planting, Money mode, other window sizes and long sessions.

Follow-ups parked by the owner are in [parked-follow-ups-20261216.md](parked-follow-ups-20261216.md).
