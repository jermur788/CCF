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

INTEGRATION DECISION: NEEDS CHANGES
