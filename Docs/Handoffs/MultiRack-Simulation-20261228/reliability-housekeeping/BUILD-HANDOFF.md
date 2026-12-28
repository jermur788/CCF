# 2D reliability, upload safety and browser checks

Builder handoff for `feat/multi-2d-reliability-and-housekeeping-20261228`, based on `418ce94c895d55fa31b972461d2f5b3b8fda3c80`. Code through `ad598da6d93bd049a1233e77444540f86495c764`. The prepared worktree was clean. Commits are local for coordinator review. No push, merge, Unity run, package change, save schema change or simulation change.

## Player-visible changes

**A. Cycling after C.** The map took Tab away from the browser but returned early while busy. A second gap followed the save while the page refreshed the engine's candidate list. In `src/Ui/multi/main.js` each owned Tab or Shift+Tab now waits for the outstanding Crop command and the shared candidate read, then takes one step from the selection left by the preceding press. The list is rebuilt from the current rings, so an already marked tree leaves the candidate list and the existing spatial order, current rack and marked-tree fallback still apply. The save reference is released in a finally block. Refusals leave the original list usable. An exception, lock, changed rack or new session cannot leave a queue behind. Text fields, dialogs and F6 navigation retain their existing handling.

**B. Work Plan comparison.** Completing a half can leave the Work Plan tab open, bypassing its usual dismissal on tab change. The tutorial dock sync in `main.js` observes the existing half state. On leaving either marking half, `panels/work-plan.js` clears the comparison and resets the toggle and contents. The map redraw drops proposal rings. Existing request identity checks ignore late replies. Ordinary edits within a half keep the comparison open.

**C. Encyclopedia.** `encyclopedia/topics.js` now uses a four-year review on Average Diameter and Basal Area (the second matching heading), and a four-year tutorial cycle on CCF. Crop Trees distinguishes first thinning at roughly 5–7 m from the course guideline of 10–12 m at maturity. This is teaching copy only. No links or tutorial files changed.

**D. Uploads.** The delimited reader formerly accumulated an entire record before checking its width. Detection parsed the header separately, and a header with millions of empty names could produce millions of issues. The shared parser now allows up to **512 fields per logical record**, including the header. This leaves room for hundreds of survey attributes. An extra separator in a data row fails immediately against the actual header width. Quoted delimiters and embedded newlines remain inside a field. The upload service reuses the strict UTF-8 decode for header detection and refuses malformed headers before reading the records. The generic and drone CSV readers use the parser's validated name map. The existing byte and record caps still apply. Width errors use `MalformedDelimitedText` with the column limit or `RowFieldCountMismatch` with the row and header width. ZIP and GeoJSON parsing are unchanged.

| Input to the local upload service | Elapsed | Allocated on the calling thread |
| --- | ---: | ---: |
| Base parser, 262,144 commas | 1,490.0 ms | 353,567,960 bytes |
| Fixed parser, 15,728,640 commas | 131.9 ms | 63,979,664 bytes |

The scaled baseline used the new test with `new byte[256 * 1024]` before the parser change. The original 38 checks passed and the new typed width assertion failed. The large baseline was deliberately avoided. The regression uses a generated 15 MiB buffer and starts the stopwatch and allocation measurement after filling it. The numbers include stream copying, hashing and decoding, exclude fixture creation and are not peak resident memory. Gates are under 2 seconds and under 80 MiB allocated. Additional cases cover a 128-column survey retaining its last quoted attribute, the 512/513 boundary for CSV and TSV, and invalid headers or excess fields before an unterminated quote.

**E. Browser drivers.** All four named drivers were reproduced on the base UI at 1280×720. Final behaviour and pacing reached the old shared welcome assertion. R3 passed 21 checks before timing out on the welcome. Map entry timed out waiting for the same card on its browser route. Initial concurrent software-rendered runs also timed out earlier in loading. Isolated headless GL runs confirmed the specific failures.

- Final behaviour now checks that three returned marks lead directly to independent practice, completes both guided halves and exercises actual retained marks, right clicks, deliberate unmarking, execution, Year 4 follow-up, reload and a fresh server with Load.
- Pacing uses the current shared `passFirstCard` helper. Its `few` route holds the real Crop POST until Chromium delivers Tab or Shift+Tab and checks the adjacent candidate after release. Both half finishes start with a visible comparison and drawn rings. The test checks the cleared panel, toggle, proposal state, rings and unchanged Work Plan tab, then follows the course to Years 4 and 8.
- R3 verifies the returned draft, toast, practice after reload, ring guide, Overhead and Restart. Screenshots go to the requested output directory.
- Map entry checks browser-only, returned-walk and refused-Restart routes, keyboard activation, layout, stale flag removal, and the difference between returning with three marks and none. One HTTP 409 is intentional on the refusal route.

The course has 14 Stage 1 tasks and no separate welcome, navigation sequence, mark check or Stage 1 History task. The drivers follow their replacements. The shared opening module was unchanged. Of its eleven importers, final behaviour and pacing were exercised. No other importer was changed or rerun. This work does not certify every historical driver or every optional pacing variant.

## Verification

Run from `Tools/MultiRackSitkaP1Lab` in the prepared worktree. SDK 8.0.133 and Node 24.22.1 were used. All browser processes were headless with disposable loopback servers and browser profiles. The launcher test uses its own scripted player and the real bridge API. No real display was used. A private virtual X display provided GL because the default headless software renderer stalled on this machine. The virtual display number was free when selected.

```bash
export NODE=~/.local/share/vite-plus/js_runtime/node/24.22.1/bin/node
export NODE_OPTIONS=--no-warnings CCF_ANGLE=gl
export PLAYWRIGHT_MODULE=$(echo ~/.npm/_npx/*/node_modules/playwright-core/index.mjs)
export OUT=~/ccf-scratch/2d-housekeeping-20261228-out
mkdir -p "$OUT"
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
dotnet build tests/s1-save-continuity/LauncherHost/LauncherHost.csproj -c Release
"$NODE" build/2d-gate/module-graph.mjs
dotnet run --project tests/Core/WoodlandImportUploads -c Release
"$NODE" tests/candidate-cycling/candidate-cycling.test.mjs
"$NODE" --test tests/extend-compare-20261225/extend-compare.test.mjs
"$NODE" tests/encyclopedia/encyclopedia.test.mjs
"$NODE" tests/wave4-stage1-fixes/wave4.test.mjs
"$NODE" tests/wave4-cleanup/wave4-cleanup.test.mjs
"$NODE" tests/playtest-fixes-20261217/playtest-fixes.test.mjs
```

| Check | Result |
| --- | --- |
| Release UI and LauncherHost builds | 0 warnings, 0 errors each |
| Module graph | 63 reachable, acyclic, one module script |
| Uploads | 41/41 including 16 generic CSV, 12 drone and 13 service |
| Candidate cycling | 83/83 including a burst across delayed replies, refusal and rejection |
| Extend and Compare | 21/21 |
| Encyclopedia | 33/33 including all 17 reason links |
| Wave 4, Wave 4 cleanup, keyboard playtest | 11/11, 21/21, 25/25 |

```bash
unset DISPLAY WAYLAND_DISPLAY
Xvnc :87 -localhost -nolisten tcp -rfbport -1 -geometry 1920x1080 -depth 24 &
virtual_display=$!
trap 'kill "$virtual_display"' EXIT
export DISPLAY=:87 GALLIUM_DRIVER=zink
for w in 1280 1920
do
  h=$((w * 9 / 16))
  timeout 180s "$NODE" tests/s1-final-behaviour/drive-final-behaviour.mjs "$OUT/final-$w" "$w"
  timeout 180s "$NODE" tests/s1-tutorial-pacing-20261225/drive-pacing.mjs "$OUT/pacing-$w" "$w" few
  timeout 180s "$NODE" tests/playtest-r3-20261223/drive.mjs "$OUT/r3-$w" --only="$w"
  timeout 180s "$NODE" tests/map-welcome-intro/drive-map-welcome.mjs "$OUT/map-$w" "${w}x${h}"
done
```

These are the equivalent serial commands. At most two browser drivers ran together for the verification matrix. The base reproduction used the same scripts at width 1280, with `--no-shots` on R3 to protect historical evidence and `--only=browser` on map entry. Screenshots and diagnostics remain in scratch outside Git.

| Browser driver | 1280×720 | 1920×1080 |
| --- | ---: | ---: |
| Final behaviour | 44 | 44 |
| Pacing, few | 31 | 31 |
| R3 | 41 | 41 |
| Map entry, all three routes | 63 | 63 |

The counts are checks per driver, with no failures. The delayed keyboard and comparison checks are included in pacing. The non-default pacing variants, negative controls, unavailable replay recordings, old intro wording checks, real desktop shell and physical 3D walk remain unverified.

## Scope checks from the repository root

```bash
git status --short --branch
git diff --stat 418ce94c8..HEAD
git diff --check 418ce94c8..HEAD
git diff --exit-code 418ce94c8..HEAD -- Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial Tools/MultiRackSitkaP1Lab/src/Core/Phase1
sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
git diff 418ce94c8..HEAD | grep -nE '/(home|media)/'
git log --format='%h %(trailers:key=Executed-By)' 418ce94c8..HEAD
```

Expected scope is the four delimited upload files, three UI files, eight test files and this handoff. No tutorial or Phase1 diff, no host path matches and no tracked evidence changes. The frozen DLL stayed at `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. All work remains on the feature branch for independent review.
