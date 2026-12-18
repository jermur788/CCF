# Build handoff — Management & Launcher playtest fixes (2026-12-17)

**Branch:** `feat/ccf-mgmt-launcher-playtest-fixes-20261217`
**Built from:** `e563786a` (the Management/Launcher staging tip). Nothing has been pushed or merged.
**Checked at:** `1124a981` (the last code and test commit; this handoff is the commit after it).

This note is written for the owner. Each item says what changed, how to see it in the app and what nobody has checked
yet. "Browser check" means the new headless Chromium driver (see *Check results*). The Windows desktop app, WebView2
and Unity were **not** run for this pass.

## Commits

| SHA | What |
|---|---|
| `0b4b69b8` | Title: THE over the C of Continuous, tighter stagger (map title screen and launcher status screen) |
| `90941b31` | Launcher: a Quit message from the map page closes the simulator |
| `47db10ee` | Map: Quit buttons, Restart Scenario 1, no phantom Continue, opening veil |
| `c12ae82f` | Scenario 1 copy: a uniform, even-aged plantation competing for space and light |
| `b097dd82` | Stand Inspection hidden behind a flag; Step 8 spotlights Show Crop Candidates |
| `77280689` | Narrower, taller tutorial card; smaller compact text; page zoom blocked |
| `11addcad` | Short Skip to Review dialog; the review panel "opens on the right" wording |
| `87ec987d` | Tab keeps cycling after a competitor tick box; Stage 2 keeps Extend |
| `187bfb6d` | Launcher README mentions Quit |
| `1634a69d` | New unit checks and Chromium driver; older checks aligned with the deliberate changes |
| `8249f43d` | Older floating-tutorial driver expects the narrower card |
| `1124a981` | Driver: desktop Quit checks on a fresh page; title allowance scales with width |

To try it: build `Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj` (Release), start the UI server with
`fixtures/derived`, open the printed `/multi` address. For the desktop behaviour (Quit, the 3D walk) the launcher has to
be packaged and run on Windows, which was not done here.

---

## 1. Title and loading screens: THE over the C, tighter stagger

**What changed**
- Map title screen and the opening veil share one lockup: `src/Ui/multi/intro/intro.css:72` (`--x:11cqw; --step:4.2cqw`,
  was a wider stagger), `:79` (THE gets a small optical inset so its T sits over the C's curve), and the matching
  Continuous / Cover / Forester offsets beside it. The shade behind the title turns 7° instead of 14°.
- Launcher status screen: the single title line became four stacked lines with the same stagger,
  `Tools/CcfUnifiedLauncher/Desktop/Home.xaml:70` onward (THE, Continuous, Cover indented 24, FORESTER indented 49).

**How to test** Open `/multi` in a fresh browser profile. On the first introduction page THE starts above the C of
Continuous, Cover steps in a little, Forester a little more. On Windows the launcher's status screen (shown while the map
loads) uses the same arrangement.

**Measured** (browser check, 1280×720): the first glyph of THE starts at x=144.6 and the C at x=140.8, about 4 px apart.
The C's curve bulges left of its box, so by eye they line up.

**Not verified** The launcher's WPF screen was compiled (0 warnings) but never drawn: no Windows here.
**Unity-only loading screen:** the Unity player has no CCF title or loading text. It shows Unity's own splash screen
(`ProjectSettings/ProjectSettings.asset:20`, `m_ShowUnitySplashScreen: 1`). Changing that is a Unity/ProjectSettings
task outside this pass. If you want the 3D load to show the same title, that needs a separate Unity task.

## 2. Quit button (Starting Menu and Settings)

**What changed**
- Page: a Quit pill at the top right of the Starting Menu (`multi.html:1264`) and *Quit the game* in Settings
  (`multi.html:1325`). Both stay hidden unless the page runs inside the desktop app (`main.js:1805 syncQuitButtons`).
  With unsaved work, Quit asks first in a plain dialog that opens on Cancel (`multi.html:1488`, `main.js:1809
  onQuitClick`), then posts `{type:'ccf-quit-app'}` (`main.js:1820`).
- Launcher: `Core/RackWalk.cs:12` accepts exactly that message (nothing else in it, only from the map page) as
  `PageMessage.Quit`. `Desktop/ManagementView.cs:113` passes it on, and `Desktop/Home.xaml.cs:257 QuitFromPage` closes the
  window. The window's own "close while a 3D walk is open?" question still applies, but it no longer asks a second time
  about unsaved work the page has already asked about.
- `Tools/CcfUnifiedLauncher/README.txt` now mentions Quit.

**How to test** In the desktop app, open the Starting Menu: Quit is at the top right. With a woodland you have changed
and not saved, Quit asks *Quit without saving?*. Cancel keeps you in. Confirm closes the simulator. With nothing unsaved
it closes at once. Settings → *Quit the game* does the same. In an ordinary browser neither button appears, because a web
page cannot close its own tab.

**Browser check** Driver: in a plain browser both buttons stay hidden. With a stand-in for the desktop bridge both are
shown, and Quit on a page with nothing unsaved posts exactly `{type:"ccf-quit-app"}`. The unsaved-work path was checked
by hand in an earlier preview session with the same stand-in, not by the driver: Quit asked first, Cancel posted
nothing, and confirming posted the quit message. Launcher message parsing: new checks in
`Tests/WalkChecks.cs` (accepted from the page and `page#map`; refused with extra fields, wrong case, wrong type, root
URL or another port).
**Not verified** The real WebView2 → WPF close on Windows.

## 3. No phantom Continue Scenario 1

**What changed** When the page starts with no woodland open but browser storage still says Scenario 1 is under way, it
asks the server for the saved-game list once (`main.js:1847 checkStaleScenarioOne`):
- no saved games: the left-over Scenario 1 records are dropped (other lessons kept) and the menu offers *Start Guided
  Tutorial* (`tutorial/curriculum.js:83 staleScenarioOneProgress`, `tutorial/runner.js:1536 settleStaleScenarioOne`);
- saved games exist: the tile still says *Continue Scenario 1*, with "Load your saved woodland to continue", and
  clicking it opens Load (`main.js:1718`, `main.js:1757 onScenarioOneClick`);
- a woodland still open in this session keeps Continue as before.

**How to test** Play into Stage 2, close the simulator without saving, start it again: the menu says *Start Guided
Tutorial*. Save once, close and reopen: *Continue Scenario 1 · Load your saved woodland to continue* opens Load.

**Browser check** A fresh server with stored Stage 2 progress and no saves showed *Start Guided Tutorial*, no Restart
link, and only the Scenario 1 records gone. The saved-game case was checked by hand in the preview browser earlier in
this pass (not in the driver).
**Not verified** The Windows app, whose storage is restored from `%LOCALAPPDATA%\CCFSimulator\preferences.json`.

## 4. Restart Scenario 1

**What changed** *↺ Restart Scenario 1* on the Starting Menu (`multi.html:1282`), shown only while Scenario 1 is under way
(`main.js:1722`). It asks *Restart Scenario 1?* (opens on Cancel; `main.js:1826`), then shows the briefing again. Begin
makes a fresh Stage 1 woodland and starts the opening 3D walk (`tutorial/runner.js:1523 restartScenarioOne`,
`curriculum.js:74 scenarioOneRestartPlan`). Your answer to the question counts as the unsaved-work answer, so it is not
asked twice (`runner.js:1287`).

**How to test** Mid-Scenario, Menu → *↺ Restart Scenario 1* → Restart → the briefing → Begin. You are back at Stage 1
Step 1, Year 0; in the desktop app the 3D walk opens first.

**Browser check** Confirmation opens on Cancel; Restart → briefing → veil → Stage 1 Step 1 at Year 0.
**Not verified** The 3D walk part on Windows.

## 5. Begin Scenario 1 without a flash of the 2D map

**What changed** Begin puts up an *opening veil* first: the title screen with one status line, "Opening Scenario 1 in 3D…"
(desktop) or "Setting up Scenario 1…" (browser) (`main.js:1766 onBriefingBegin`, `main.js:1869`, `multi.html:1816`,
`intro.css:99`). Only then does the Starting Menu close. The veil stays up while the starter woodland is made and while
the 3D walk is starting, opening or open (`walk.js:79 hooks.walkActive`, `runner.js:1548 openingWalkPending`). It comes
down by itself once none of that is happening (`main.js:1887 settleOpeningVeil`).

**How to test** Desktop app: Start Guided Tutorial → Begin Scenario 1. The title screen stays until the 3D stand is open,
and you never see the 2D map behind it. When you return from the walk, the map is there.

**Browser check** At Begin, the veil was already up when the Starting Menu closed. An earlier preview check with a
stand-in bridge kept the veil up through the whole "Opening Rack 1 in 3D…" dialog and lowered it after Cancel.
**Not verified** The real Unity window opening over the veil, and how long the veil shows on a slow PC.

## 6. Honest Scenario 1 wording

**What changed** The briefing (`multi.html:1796`), the Stage 1 intro (`tutorial/lessons/01-reading-releasing.js:69`) and two
Sitka encyclopedia lines (`encyclopedia/topics.js:249`) now describe a uniform, even-aged Sitka spruce plantation whose
trees compete for space and light. No Scenario 1 text says "dark" or "closed canopy". The Unity assets were searched too:
none of their text makes that claim.

**How to test** Read the briefing before Begin and the Stage 1 card.
**Not verified** Ecology wording was not re-checked against sources. The new lines only describe even-aged planting and
competition, which the simulator models.

## 7. Stand Inspection hidden for this build

**What changed** One switch, `store.js:246 STAND_INSPECTION_ENABLED = false`, hides:
- the *Inspect in the stand* button (`main.js:104`);
- the `I` key (`main.js:3716`);
- middle-click (`main.js:395`) and the open path (`main.js:368`);
- the I / Middle-click rows and Stand Inspection mentions in the `?` controls card (`store.js:258`);
- the Stand Inspection contrast setting and the Overlays inspection section (`main.js:4070`);
- the "Press I" hint in Stage 2.

All of its code is still there. Setting the flag to `true` brings it back.

**How to test** Select a tree: there is no Inspect button. `I` and middle-click do nothing. `?` lists no Stand Inspection
controls.
**Browser check** The controls card had no rows and the switches were hidden. The `I` and middle-click behaviour is covered
by the new unit check W2-K00.

## 8. Step 8 spotlight points at Show Crop Candidates

**What changed** `main.js:2311 draftingWaveControl` points at Overlays, then *Show Crop Candidates*, even when *Show Habitat
Candidates* is still on from the Habitat Tree step (it used to point at the Habitat switch). The two switches are
exclusive, so turning Crop on turns Habitat off.

**How to test** Stage 1, after the Habitat Tree step: the gold ring is on Overlays, then on Show Crop Candidates.
**Not verified** Not walked through to Step 8 in a browser this pass. A unit check pins the code.

## 9. Side tutorial card at 100% and 125–150% scaling

**What changed** (`multi.css`)
- Narrower card: 352 px on large screens, 276 px below 1600 px wide (was 400 / 300) (`:1511`, `:1519`).
- Its height limit now reaches one gap above the lens bar on small screens too, instead of stopping 112 px short (`:2728`).
- Slightly smaller text below 1600 px: heading 1.18 rem, note 0.85 rem (`:1677`).
- Ctrl+wheel and Ctrl + / − / = / 0 no longer zoom the page (`store.js:251`, `main.js:4314`). The launcher already turns
  WebView2 zoom off. The map's own wheel zoom still works.

**How to test** At 1280×720 (or a 1920×1080 screen at 150%) the card is narrower and a long step fits without scrolling.
Ctrl+scroll over the card changes nothing.

**Browser check** 1280×720: card 276 px wide. Its top is 62 and its bottom limit is 650, while the lens bar starts at 662.
Step 1 fits without scrolling. Ctrl+wheel, Ctrl+= and Ctrl+− were blocked and the page kept its size. The same checks ran
at 1920×1080 and at 150% scaling (results below).
**Not verified** Real Windows display scaling inside WebView2.

## 10. Skip to Review dialog

**What changed** `panels/time-history.js:157–163`: one line ("The woodland moves on 4 years, one normal year at a time.
If something stops it early, you will be told why."), no small print (`:175` hides the empty note), Cancel (focused)
and *Skip 4 years*. Skip N cycles keeps its longer text.

**Browser check** Text and buttons exactly as above; focus on Cancel; note hidden.

## 11. "The review panel opens on the right"

**What changed** Stage 1 *Advance to Year 4* (`01-reading-releasing.js:242`), *Read the Visual Review Snapshot* (`:253`)
and Stage 2 *Advance to Year 8* (`:346`) now say the review panel opens automatically on the right. The "how" text says
to use More → Results only if you closed it.

**Browser check** After Skip to Review the right-hand panel was on Results.

## 12. Stage 2: Tab after tick boxes and Add to Fell plan

**Root cause** `main.js` treated every `<input>`, tick boxes included, as typing (`isTypingContext`). After you click a
competitor's tick box, the panel redraws and puts focus back on that box. The next Tab was then handed to the browser
and walked through the panel instead of stepping to the next tree.

**What changed** For Tab only, a tick box, radio button or slider no longer counts as typing (`candidate-cycling.js:346
keepsTabForTyping`, `main.js:3337 isTextEntryContext`, used at `main.js:1288`, `:1358`, `:3571`). Text fields still keep
Tab, and Space still ticks the box.

**How to test** Stage 2: tick a rival in the Tree tab with the mouse, then press Tab. The next tree is selected and
focus returns to the map. The same happens after *Add to Fell plan*. After Skip to Review (Year 4), turn on Show Crop
Candidates: Tab steps through them.

**Browser check** All three behaved as described: after a tick, after Add to Fell plan, and after the 4-year advance.
**Note** Pressing Space while focus is on a tick box ticks or unticks it (normal browser behaviour). It does not add the
rivals to the Fell plan, which the Stage 2 card suggests. See *Questions*.

## 13. Stage 2 Extend Treatment

**Root cause** During the guided tutorial the Extend tab is only enabled on a step that allows it:
`panels/work-plan.js:474 extendTreatmentAvailable()` requires `[data-tutorial-extend="true"]` on the step card, which
`tutorial/runner.js:921` sets from the step's `extendTreatment` flag, and `work-plan.js:682` disables the tab otherwise.
Only Stage 1's *Carry Across to Rack 2* step had the flag, so Extend was off for the whole of Stage 2.

A second, smaller cause: `renderAll` updated the Extend tab *before* the tutorial card was redrawn. So when a step that
allows Extend first appeared, the tab could stay disabled until something else caused a redraw.

**What changed** Stage 2 *wave2* and *execute* carry `extendTreatment: true` (`01-reading-releasing.js:324`, `:339`). The
*wave2* "how" text mentions the Extend tab. `main.js:2516` refreshes the Extend tab straight after the card is drawn.
Regression checks are in `tests/playtest-fixes-20261217/playtest-fixes.test.mjs` (I13) and the browser driver.

**How to test** Stage 2, at the *Give your crowded Crop Trees a follow-up release* step: the Extend tab on the right is
enabled and opens with Rack 1 as the source.
**Browser check** At *wave2* the step card carried the flag, the tab was enabled, and it opened.

## 14. Diagnostic only: second review and the 3D walk

No code was changed for this item. The walk could not be reproduced here (no Windows, no Unity). From reading the code,
the most likely causes, in order:

1. **The 60-second lease runs out while Unity is busy.** Unity holds an edit lease that it must renew every 15 s
   (`src/Ui/MultiApi.UnityBridge.cs:17` `LeaseSeconds = 60`, `:138` `heartbeatSeconds = 15`). If no renewal arrives for 60 s,
   `RemainingSecondsLocked` (`:73–81`) marks the walk `expired`. The page then reports "The 3D view stopped responding"
   (`multi/walk.js:8`) while Unity is still open, and Unity's later renewals are refused as an invalid lease (`:86–87`).
   After the second review the stand is older and fuller, so a Unity load or frame long enough to miss four renewals is
   more likely.
2. **The woodland changes between asking for the walk and Unity taking the lease.** The page registers an `opening` walk
   with the current fence (`MultiApi.Walk.cs:58–75`). When Unity acquires the lease, `CheckOpeningLocked` (`:39–44`)
   cancels that walk if the woodland changed in the meantime, and the acquire then starts a new walk with no rack
   (`UnityBridge.cs:132`). The page sees a different walk id and says "The walk changed. Check the current Work Plan."
   (`walk.js:164–169`). Any write in that window, such as finishing a review step or the Work Plan, could cause it.
3. **Leaving the walk.** On exit the launcher cancels a walk that is still `opening` or `walking`. The page re-reads the
   woodland in `finish()` (`walk.js:112–135`). If that re-read fails, it shows "Re-read the woodland to refresh the map".

**To reproduce** In the desktop app, play to Year 8 (second review), open Walk This Rack in 3D and note:
- the exact message the map shows;
- how long Unity took to open;
- whether the launcher log has lease or "UnityBridgeLeaseInvalid" lines.

A first look in the launcher log will tell (1) and (2) apart.

**Proposed fix, once confirmed**
- For (1): Unity renews on a timer that keeps running during loads, or the server gives a longer lease while the walk is
  `opening`.
- For (2): do not register the walk until the page is idle, and keep the rack on the new walk instead of `Walk(null)`.

Both fixes touch `src/Ui` C# and Unity, so they need your go-ahead.

---

## Check results

Checked at `1124a981`.

Commands ran from `Tools/MultiRackSitkaP1Lab` unless noted, with .NET SDK 8.0.134 and Node 22.22.1. `TMPDIR` was a short
folder outside the repository.

| # | Check | Command | Result |
|---|---|---|---|
| 1 | UI Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| 2 | Launcher builds | `dotnet build Desktop -c Release`; `dotnet build Tests -c Release` (in `Tools/CcfUnifiedLauncher`) | 0 warnings, 0 errors each |
| 3 | Launcher tests | `bash Tools/CcfUnifiedLauncher/test.sh` | **211 checks passed**, exit 0 |
| 4a | Unity bridge | `dotnet build tests/UnityBridge.Tests -c Release`; `dotnet run --no-build -c Release --project tests/UnityBridge.Tests` | **646 checks** PASS, exit 0 |
| 4b | Saves | `dotnet run --project tests/Phase1.Save.Tests -c Release` | **104/104 passed** |
| 4c | Windows file checks (Linux run) | `dotnet run --project tests/WindowsFile.Tests -c Release` | **30 passed, 0 failed, 4 skipped** |
| 4d | New unit checks | `node tests/playtest-fixes-20261217/playtest-fixes.test.mjs` | **13 passed, 0 failed** |
| 4e | All `tests/*/*.test.mjs` (36 files) | `node <file>` each | 22 files pass. The 14 failing files fail exactly as on the base, with the same check names and first errors (list below). Nothing new fails. |
| 4f | Intro contract | `node tests/intro-three-page/check-intro-contract.mjs` | 145 checks, 2 failed, both failing on the base too |
| 5 | Browser checks | `CHROMIUM=/usr/bin/chromium-browser DOTNET=<dotnet> TMPDIR=<short> node tests/playtest-fixes-20261217/drive-playtest-fixes.mjs <out> 1280x720 1920x1080 1280x720@1.5` | **102 passed, 0 failed**, exit 0: 34 checks each at 1280×720, 1920×1080 and 1280×720 at 150% (`--force-device-scale-factor=1.5`), main journey plus the desktop Quit page. Each size has its own page-events file with no console errors, exceptions, CSP violations, 404s or 5xx. The "animation frames starved" fallback below was logged 3 times. |
| 6 | Scope | `git diff --name-only e563786a..HEAD` | Only `src/Ui/multi/**`, `tests/**`, the launcher's `Core`, `Desktop`, `Tests` and `README.txt`, and this folder. `src/Core` diff: **0 lines** |
| 7 | Privacy | The brief's privacy grep over `git diff e563786a..HEAD` (home-folder paths, Windows user folders, account and mail names) | **0 hits**, re-run after this handoff was committed |
| 8 | Pinned P0 reference | `sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, unchanged |

**About the browser run.** The browser draws the 2.5D stand in software (ANGLE SwiftShader) on this PC's CPU, so one size
takes about 25 minutes. In the Year-4 stand a frame can take seconds, so the tutorial's queued redraw (an animation frame)
can wait longer than a check does. When that happens the driver runs the page's own `renderAll` once and logs it
("animation frames starved"). It never changes the woodland or the tutorial itself. On a real GPU this does not arise.
The Quit checks with the stand-in desktop bridge run on a second, fresh page (`desktop` mode runs only those).

### Older tests that already failed on the base commit

These were failing on untouched `e563786a` and fail the same way now (no new failures):

- `demo1-builder` W03;
- `encyclopedia` (prune "Why" topic);
- `playtest-ch1-ch2-fixes`;
- `stage1-polish` P01;
- `time-safety-shortcuts` T01 and T04;
- `tutorial-planting/chapter2`;
- `tutorial-s1-50yr/stages`;
- `walk-rack` 1;
- `wave2a-panels` 1 and 4;
- `wave2-stand-inspection` V2 and T3;
- `wave3` 1 and 7;
- `wave4-stage1-fixes` 2, 4 and 5;
- `intro-three-page/check-intro-contract` (2 of 145, stale title CSS expectations).

The coordinator reports `tests/stage1-playtest-polish/drive-stage1-polish.mjs` fails on the base too. No other older
browser driver was run in this pass.

### Older tests changed on purpose

- `time-safety-shortcuts`: six Stand Inspection checks (W2-K01, K02, K07, K08, K11, K12) print SKIP while the flag is off. A
  new W2-K00 checks that I and middle-click stay shut. K15 keeps everything except its middle-click half.
- `wave2-stand-inspection` S1, `wave4-cleanup` 2, `candidate-cycling` s2 and `demo1-builder` R1 follow the new code
  patterns.
- `stage1-polish` P11 expects the smaller compact text, and `floating-tutorial-ux` expects the 352 / 276 px card.

## What was not tested

- Anything on Windows: the WPF title, the Quit close path through WebView2, and real display scaling.
- Unity: the opening walk under the veil, the Restart walk, item 14.
- Step 8's spotlight (item 8) in a running browser; a unit check covers the code.
- The Space-on-tick-box behaviour noted under item 12 (unchanged).
- `tests/floating-tutorial-ux/drive-floating-tutorial.mjs` was updated for the narrower card but not run. No other older
  browser driver was run.

## Questions for the owner

1. Item 12: in Stage 2, should Space add the ticked rivals even while focus is on a tick box? Today the browser ticks or
   unticks the box instead. Changing it would mean Space no longer ticks boxes from the keyboard.
2. Item 14: may the next pass change the walk lease or registration (`src/Ui` C#, possibly Unity) once a launcher log
   from a failing walk is available?
3. Item 1: do you want the Unity player's own splash replaced by the CCF title? That is a separate Unity /
   ProjectSettings task.
