# Independent review of local survey and drone LiDAR import

Reviewed `a624cdf43f03937bb5cf8f53401ffc612755566c` against `8efd819e0a4e6de43d538d29664739598506adef`. The last code and test commit was `85140aa350614ed3b9bd44ca74037d6ac9270d2e`.

Two problems need fixing. A damaged coordinate can freeze the map, including on reload. Leaving a survey after reloading can also put the player into a woodland they never chose. I found no change to the player's saved data.

## BLOCKING 1 — The map can get stuck drawing grid lines

1. On a disposable server, prepare a CSV with the header `tree_id,x_m,z_m` and two rows, `a,1,1` and `b,1e24,2`.
2. Before opening the plot, put a breakpoint inside the first grid loop in `src/Ui/multi/dialogs/survey-map.js:157`. Keep execution paused after checking successive iterations to avoid exhausting the browser.
3. Import the file and choose **Look at this plot**. Both the check and open requests succeed. The second tree reaches the map at X = 1e24. The loop never moves on to the next grid line.

In Chromium at 1280×720 I capped SVG line creation at 50 in the test page. Lines 49 and 50 both started at −1.0000000000000003e+23. At that magnitude adding the maximum step of 10,000 leaves X unchanged. Even smaller ranges can require an enormous number of lines. The server has already stored the active inspection, so reloading tries to render it again. I stopped the check before a crash.

Bound the number of grid lines independently of the input range and handle unusable extents before opening or restoring a map. Test both a damaged large exponent and a finite range that would generate too many lines. The player must get a usable map or a clear refusal and retain a way out.

## BLOCKING 2 — Reload loses the return to the Starting Menu

1. Start a fresh server. Without choosing any woodland, import a valid file from the Starting Menu and open a plot.
2. Reload the page, dismiss the introduction and choose **Return to normal woodland**.
3. At both 1280×720 and 1920×1080 the menu stays hidden. The player sees the startup stand at year zero with play controls. Without the reload the same steps correctly return to the menu. Cancelling another import and then opening a second file after reload also reproduced this.

`src/Ui/multi/main.js:1677` treats an inspection as a chosen woodland. The flag at lines 2090–2105 that remembers a blank start is lost on reload. Preserve or recover the actual return destination, including when a real game is already in progress. In `tests/local-survey-upload/e2e.mjs` the reload case checks the woodland and saves after exit but misses the visible destination. Assert the menu is visible and the startup stand is inaccessible there, and separately check return to a chosen game.

## NOTE — The page can retain the previous file after exit

Open a multi-plot file, exit normally, then inspect the module state in `dialogs/survey-upload.js`. The successful open stores the bytes in `onScreen` at line 238. The dialog closes while the inspection is active, so its close handler keeps that reference. Leaving inspection later does not clear it. This can retain one file of up to 16 MiB in page memory until another open, a dialog close outside inspection or a reload. Clear that reference and the file input when leaving inspection. I saw no evidence of a disk copy.

## Checks and evidence

- The worktree started clean. I checked the live coordination document, task scope, diff and embedded modules. All 33 changed files were within scope. `git diff --check` was clean. The Release UI build with SDK 8.0.133 and the supplied reference DLL had zero errors and warnings.
- I ran independent Playwright checks on fresh loopback servers at both sizes and viewed the chooser, settled survey and exit screenshots. I used keyboard navigation from the menu through plot choice, lens, zoom, pan, reset, tree inspection, cancellation and exit. Automation supplied the files and dismissed the introduction. I tried a custom two-plot archive and a second CSV. The normal runs had zero console, page or HTTP errors and zero document width overflow at the sampled screens. Markup in names, plot IDs, tree IDs and species appeared as text. The built-in Donadea and Mersch plots each showed 20 markers, zoomed and switched to species. After returning to the menu via a fresh page load I started Scenario 2 and saved a new slot at each size. Both saves reported durable success.
- A complete GeoJSON received the engine's candidate rating and remained read-only. I held a valid advance request partway through its body, opened that file, then finished the request. It returned 409 with WoodlandInspectionReadOnly. Advance, save and plan approval were refused, the session fence stayed unchanged and the same advance request succeeded after exit.
- I checked declared and chunked 16 MiB plus one byte refusals (413), a shorter declared length with extra bytes (only the declared 372 bytes were read), and oversized JSON on load and save (413). Wrong origin, wrong type, empty upload parameters and an active walk lease were refused. During a paused upload a view read completed in 543 ms and lease acquisition was refused. The bridge counts active writers during body reads. The host lock covers publication, with parsing outside it.
- A truncated ZIP, a compressed archive expanding to 65 MiB, NaN and overflowing coordinates were refused. A 12,000-record CSV with 2,900 living trees took 357 ms to check. A 130-plot archive took about 3.1 seconds. Three concurrent 3,000-tree checks succeeded in 163 ms combined. The process peak resident memory through this sequence was about 158 MiB. The semaphore limits parsing, while each request buffers its own file before waiting. These are sample observations on a shared machine.
- Scratch mutations worked. Forcing uploaded inspections to allow time caused two API failures out of 113 checks. Freezing the lens in the served module caused four browser failures out of 82 at 1280×720. The API run also exercised wrong and missing origin, wrong token, interrupted uploads and disk comparisons. The browser run exercised the script-like filename and tree fields. I used the original reviewed build for the independent functional checks.

## Limits

I did not exhaust memory, run sustained load, measure precise mutex hold times, or wait for a browser crash. I exercised the walk lease through HTTP without Unity. I used synthetic exports and the built-in datasets on Linux Chromium. I did not run Windows, the launcher, other browsers, Unity, the excluded suites or a full unrelated gameplay sweep. I did not independently repeat the coordinator's unchanged gate runs. No source changes, push, merge or PR.

## Delta re-review

The first review's decision was NEEDS CHANGES at `a624cdf4`. I reviewed the repair from there through `c918af3826648d48f229de38b7d56650864d34ab` (last code and tests `7c8044312c69028f3d11ea346e51c6e43f4b72f6`). All 17 changed files were within scope. I found no personal names, host paths or rack terminology problems in the added text. The local merge preserved both ledger entries. Only this review and the ledger differed from the repair. The Release UI built cleanly with SDK 8.0.133 and the supplied DLL.

### Earlier findings

- **Blocking 1 closed.** At 1920×1080 and 1280×720 in Chromium, the original two-row CSV with 1e24 and the 1e9 variant both got a clear refusal naming the trees. Closing the chooser and reloading left the menu usable. The server checks the whole plot before opening. The browser also limits grid lines independently of the coordinates. I capped line creation in the probes.
- I tried spans of 999,999.99, 1,000,000 and 1,000,000.01 metres. Only the last was refused. Origins just below and above one billion metres were accepted and refused respectively. A damaged first plot in a two-plot archive was disabled and the second opened with both trees. I tried coincident positions, a quarter-square-metre plot with trees 0.00001 m apart, and the 20 Donadea records translated by 650,000 and 5,900,000 metres in a scratch archive. This tests projected coordinate magnitudes using real relative positions. The offsets are artificial. Marker counts, maximum zoom, keyboard panning and reset worked at both sizes. Tiny area read “Less than 1 m²”. Coincident dots still overlap.
- **Blocking 2 closed.** At both sizes I imported from a blank start, reloaded, dismissed the introduction and exited. The menu returned with the map inert and no Resume option. Cancelling another import and opening a second file also worked. The controls lesson returned to its chosen Year-0 woodland. An ordinary blank reload showed the menu. A normal Scenario 2 reload offered Resume, which reopened the game.
- I opened Scenario 2 at Year 0, advanced one year, saved, advanced again and loaded the earlier save. At Year 0, Year 1 and after Load I opened a survey from Woodland details, reloaded and exited. At both sizes I got the woodland back and compared the view and save listing byte for byte with their pre-import responses. I used the real HTTP commands for advance, save and load.

- At 1280×720 I changed a restored position to 1e24 in the browser response. The warning appeared, both trees remained listed and exit returned to the menu without a view read. I loaded Donadea and Mersch over HTTP because the built-in menu button is hidden in the default demo. Each showed 20 markers after reload, zoomed and returned to the menu.
- **File retention note closed.** With a two-plot archive at 1280×720 I tracked weak references to the bytes read from the file and forced browser garbage collection. One buffer remained during inspection and none after exit. The file input was empty both times.

### Notes and test quality

- **NOTE — Restart.** Open a survey from the controls lesson, stop its server, start a fresh one and click Return in the old tab. The disconnected tab stays in inspection with Return enabled. Opening the new launch URL in the same tab worked. I also copied the actual old session note into the new origin before reloading a survey there. Exit correctly returned to the blank menu. The old tab cannot reconnect by itself.
- **NOTE — Documented coordinate limit.** Import CSV rows `a,999999999,0` and `b,1000000001,2` under `tree_id,x_m,z_m`. Both appear. The handoff describes a limit on each recorded coordinate but the code checks the origin and the span. This small span drew correctly. Clarify the handoff.

- **NOTE — Keyboard timing.** Open Scenario 2, More, Woodland details and the upload window. Press Escape and read the active element as soon as the dialog is hidden. The coordinator sometimes saw the file input. My ten attempts (five per size) all returned to More. Capturing events showed the input still had focus at the start of the dialog's close event, followed by focus on More within 0–2 ms. The test waits for hidden state, which can precede that event. This looks like a premature failure. Wait briefly for the intended focus and fail if it never arrives.
- **NOTE — Boundary wording.** Import a GeoJSON boundary with corners (0,0), (1e24,0), (30,30), (0,30) and trees at (1,1) and (2,2). The refusal correctly says the positions are too far apart but asks to check two positions and lists only “A corner of the plot boundary” once. The two identical descriptions are deduplicated. Naming the corner numbers would help.
- The original browser assertions are still present, with error accounting for each part. In a scratch copy I made the served module print 999 for the number of plotted trees. Both sizes failed the original missing-position check and the process exited 1 (166 passed, two failed).

### Limits

I tested Linux Chromium with disposable loopback servers. My first probes tried to click the hidden built-in button and assumed an ordinary game reload skipped the menu. I repeated those paths using the built-in API and the visible Resume button. I did not exercise other browsers, blocked tab storage, historical save formats, Windows, Unity, the excluded suites or the coordinator's full gate runs. I found no new blocker. This review covers the named commit only.

## Addendum

Reviewed `22979cb67ef94061e560d91d18ce3c1c47ceffb6` against `c918af38`. Only the browser test changed at `52b3728278fd2a9c8fe0e8b2a7c5aa7447271c2d`, followed by the build handoff. No product changes or new blockers.

The earlier focus timing note is resolved. The test waits for the dialog to close and its event handlers to run (15-second Playwright limit), then polls actual keyboard focus for up to five seconds. No assertion was removed or its expected result weakened. The map and file checks allow more settling time. The map wait gives up after five seconds and the original measurements still decide the result. The ten-second large-file check remains.

In Chromium, removing focus return at 1280×720 failed only the More button check. In a scratch copy at 1920×1080 I delayed close events by 400 ms and disabled the map's 0 key. Focus passed and only the whole-plot reset failed. Both import runs exited 1 with 83 passes and one failure each. I did not repeat the full coordinator gate.

**NOTE — One wait has no local timeout.** In `e2e.mjs` lines 259–267, delay the file read for `first.csv` by 500 ms before choosing `second.zip` in the overlap test. The page correctly abandons the first read when the second file wins. I counted zero first-file requests, so the route handler that resolves `answeredLate` never runs. A three-second scratch watchdog caught the pending wait. The documented 180-second outer timeout bounds the suite. This can cause a false failure. Wait with a deadline for the first request to reach the route before choosing the second file, and bound the reply wait too.

INTEGRATION DECISION: APPROVED
