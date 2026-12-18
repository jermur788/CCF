# Build handoff — Management & Launcher playtest fixes (2026-12-17)

**Branch:** `feat/ccf-mgmt-launcher-playtest-fixes-20261217`
**Built from:** `e563786a` (the Management/Launcher staging tip). Nothing has been pushed or merged.
**Checked at:** `1691f1e1` (the last code and test commit after repair round 1; this handoff is the commit after it).
**Repair round 1:** an independent review of `b8e5b455` found four blocking problems and three notes. They are fixed
below; see *Repair round 1* for how each was reproduced and proved.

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
| `b8e5b455` | This handoff (first version) |
| `99291362` | Repair round 1 (B1, N2): Quit asks the page server about unsaved work; skip replies carry the flag; only usable saves count |
| `d8f82394` | Repair round 1 (B4): Start never reuses a Scenario 1 starter that has moved on; Restart sees it |
| `88d58881` | Repair round 1 (B2, N3): Stage 2 keeps Extend after Execute; Spacebar wording matches tick boxes |
| `ecec6cb3` | Repair round 1 (B3): the 2.5D toolbar slides clear of the tools rail and tutorial card |
| `1691f1e1` | Repair round 1: unit and Chromium checks for B1–B4, N2, N3; `unlock-parity` follows B4 |
| (next) | This handoff, updated for repair round 1 |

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
  Quit first asks the page server whether there is unsaved work (`main.js:1814 unsavedProgressNow`, repair round 1, B1).
  If there is, or the server cannot say, it asks in a plain dialog that opens on Keep playing (`multi.html:1488`,
  `main.js:1822 onQuitClick`), then posts `{type:'ccf-quit-app'}`.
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
shown, and Quit on a page with nothing unsaved posts exactly `{type:"ccf-quit-app"}`. Since repair round 1 the driver also
covers unsaved work after a real Skip to Review: Quit asks, Keep playing posts nothing (B1 below). Launcher message parsing: new checks in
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

Repair round 1 (N2): only saves that can be loaded or recovered count (`main.js:1873`). Corrupt, incompatible and missing
entries no longer count. The save list does not say which woodland a save holds, so a loadable Woodland Builder save
still counts, and Continue then opens the saved games for the player to choose. Narrowing further would need the server
to report each save's recipe, a server change left for later.

**How to test** Play into Stage 2, close the simulator without saving, start it again: the menu says *Start Guided
Tutorial*. Save once, close and reopen: *Continue Scenario 1 · Load your saved woodland to continue* opens Load.

**Browser check** A fresh server with stored Stage 2 progress and no saves showed *Start Guided Tutorial*, no Restart
link, and only the Scenario 1 records gone. The saved-game case was checked by hand in the preview browser earlier in
this pass (not in the driver).
**Not verified** The Windows app, whose storage is restored from `%LOCALAPPDATA%\CCFSimulator\preferences.json`.

## 4. Restart Scenario 1

**What changed** *↺ Restart Scenario 1* on the Starting Menu (`multi.html:1282`), shown only while Scenario 1 is under way
(`main.js:1724`): with stored stage progress, or (repair round 1, B4) with its starter woodland open and already moved on
past Year 0 or holding unsaved work, even before any step is completed (`tutorial/runner.js:1520 scenarioOneUnderWay`). It asks *Restart Scenario 1?* (opens on Cancel; `main.js:1826`), then shows the briefing again. Begin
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
- Repair round 1 (B3): the 2.5D toolbar (Active Rack, Reduce crown opacity, Overhead) stays centred above the lens bar
  only where that clears the tools rail and the card. Otherwise it slides right to start just past them, the same edge the
  Overlays and Map Key cards use (`multi.css:2138–2139`). At 1280×720 it used to cover the card's lower lines.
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
**Note** Pressing Space while focus is on a tick box ticks or unticks it (normal browser behaviour), and that is kept.
Repair round 1 (N3) fixed the Stage 2 card instead: it now says to click *Add to Fell plan*, and that Spacebar adds from the
map, while a focused tick box keeps its own Spacebar (`01-reading-releasing.js:310–311`).

## 13. Stage 2 Extend Treatment

**Root cause** During the guided tutorial the Extend tab is only enabled on a step that allows it:
`panels/work-plan.js:474 extendTreatmentAvailable()` requires `[data-tutorial-extend="true"]` on the step card, which
`tutorial/runner.js:921` sets from the step's `extendTreatment` flag, and `work-plan.js:682` disables the tab otherwise.
Only Stage 1's *Carry Across to Rack 2* step had the flag, so Extend was off for the whole of Stage 2.

A second, smaller cause: `renderAll` updated the Extend tab *before* the tutorial card was redrawn. So when a step that
allows Extend first appeared, the tab could stay disabled until something else caused a redraw.

**What changed** Stage 2 *wave2*, *execute* and (repair round 1, B2) *advance2* carry `extendTreatment: true`
(`01-reading-releasing.js:324`, `:339`, `:353`). *advance2* is where the card goes once the Rack 1 plan is executed, so
Extend stays open until the year moves on, and its "how" text mentions it. What may be extended is still decided by the
engine's preview and accept routes, which are unchanged. The
*wave2* "how" text mentions the Extend tab. `main.js:2516` refreshes the Extend tab straight after the card is drawn.
Regression checks are in `tests/playtest-fixes-20261217/playtest-fixes.test.mjs` (I13) and the browser driver.

**How to test** Stage 2, at the *Give your crowded Crop Trees a follow-up release* step: the Extend tab on the right is
enabled and opens with Rack 1 as the source.
**Browser check** At *wave2* the step card carried the flag, the tab was enabled, and it opened. Since repair round 1 the
driver also previews Extend from scheduled, executed, and executed-plus-pending Rack 1 removals (B2 below).

## 14. Diagnostic only: second review and the 3D walk

No code was changed for this item. The problem could not be reproduced here (no Windows, no Unity), and nothing on hand
shows which cause it is. Below are **hypotheses only**, rewritten in repair round 1 after review (N1). None is confirmed, and
the bridge should not be changed until the evidence listed after them exists.

1. **The lease runs out after Unity has taken it.** Unity's edit lease lasts 60 s and Unity is told to renew it every 15 s
   (`src/Ui/MultiApi.UnityBridge.cs:17` `LeaseSeconds = 60`; `:138` `heartbeatSeconds = 15`). With no renewal for 60 s the
   walk is marked `expired` (`:73–81`) and later renewals are refused as an invalid lease (`:86–87`, `:120`). The page then says
   "The 3D view stopped responding" (`multi/walk.js:8`). This only covers time *after* Unity acquires the lease: registering
   the walk from the page holds no lease (`MultiApi.UnityBridge.cs:127–138` creates the lease only on acquire;
   `Tools/CcfUnifiedLauncher/Core/WalkRegistration.cs` only registers and cancels walk ids), so a longer lease while the walk
   is `opening` would not cover the time before acquisition. Whether the stand at Year 8 makes Unity slower is **not
   verified**.
2. **The woodland changes between the page's walk request and Unity's acquire.** On acquire, `CheckOpeningLocked`
   (`MultiApi.Walk.cs:39–44`) cancels the `opening` walk if the woodland changed, and the acquire starts a new walk with no
   rack (`MultiApi.UnityBridge.cs:132`, `new Walk(null)`). The page does **not** reliably say so: `poll()` adopts any walk
   that is `opening` or `walking` through `show(walk)` before it compares walk ids (`multi/walk.js:163–168`), so the
   "The walk changed" message (`:166–168`) appears only when the replacement is already finished. The player may instead see
   "Walking the woodland in 3D…" with no rack.
3. **Leaving the walk.** On exit the launcher cancels a walk that is still registered, but only as a best effort
   (`WalkRegistration.cs` `ReleaseAsync`: any error is swallowed and the lease is left to expire). The page re-reads the woodland
   in `finish()` (`multi/walk.js:112–135`); if that read fails it shows "Re-read the woodland to refresh the map".

**Evidence needed before any bridge change.** The launcher writes no log today, so none of this exists yet:
- the exact text the map showed, and the walk dialog title (Rack N or "the woodland");
- from the page server, for the failing walk: the walk id, rack index and state at registration, at Unity's acquire and at
  the end; the time between registration and acquire; whether `CheckOpeningLocked` cancelled it (and which fence field
  changed); the time of each heartbeat and of the last accepted one; any `UnityBridgeLeaseInvalid` refusal;
- from the launcher: when it posted the walk to Unity, when Unity's window opened, and whether `ReleaseAsync` ran and failed;
- from Unity's player log: load time of the stand and any frame or load longer than 15 s.

A small read-only trace of those fields in the page server (behind a switch) would be the first step. It would touch
`src/Ui` C# only, but it is still a bridge change, so it needs your go-ahead.

---

## Repair round 1 (2026-12-18)

An independent read-only review of `b8e5b455` returned NEEDS CHANGES. Each blocking finding was first reproduced as a failing
automated check on the unfixed code, then fixed, then shown passing. "Before" means the UI built from `b8e5b455` (kept aside and
run through the harness's `UI_DLL` setting), or that commit's source for unit checks. "After" means `1691f1e1`.

| Finding | Reproduced (before) | Fixed in | Proof (after) |
|---|---|---|---|
| **B1** Quit could skip the unsaved-work question | Driver `repair` page, 1280×720: Begin, back from the opening walk, Skip to Review on Step 1 (Year 4). The page said `hasUnsavedProgress: false` while the server said `true`, and Quit posted `ccf-quit-app` at once. 3 B1 checks failed. Unit check B1 failed. | The skip reply now carries the flag, in both its normal and refusal forms (`src/Ui/MultiApi.History.cs:117`, `:138`, `:163`, `:785`). Quit asks the page server before closing and asks the player unless the server says nothing is unsaved (`main.js:1814 unsavedProgressNow`, `:1822 onQuitClick`). Every other state-changing reply already carries the flag (they all go through `MultiCommandAsync`), so skip was the only gap. The launcher is unchanged: it trusts the page's question, which is now always asked when it should be. | Same driver steps: page and server agree (`true`), Quit asks (*Quit without saving?*, focus on Keep playing), Keep playing posts nothing. Unit check B1 passes. Passed at all three sizes. |
| **B2** Extend disabled right after executing Rack 1 | Unit check B2 failed (`advance2` had no Extend flag). Browser: driver main journey, 1280×720: scheduled preview fine, then after Approve and Execute the card was on *advance2* with no Extend flag and the tab disabled (`{"step":"advance2","flag":false,"disabled":true}`); the run then stopped at the disabled tab. | `advance2` carries `extendTreatment: true`, and its "how" text points to the Extend tab (`01-reading-releasing.js:347`, `:353`). Core still decides what qualifies: the preview and accept routes are unchanged. | Driver, Stage 2: Extend proposes Rack 2 removals from scheduled Rack 1 removals, then after Approve and Execute (card on *advance2*, still Year 4) from the executed ones, then from executed plus a new pending one (mixed). Passed at all three sizes: 2, 2 and 3 Rack 2 removals proposed; source read "from the trees marked to fell", "already felled this year", and both. |
| **B3** The 2.5D toolbar covered the compact card | Driver, 1280×720, Stage 1 with Show me how and Why open, Overhead on, Overlays open with Habitat Candidates on: the toolbar spanned x 288–648 over the card at x 86–362. Overlap with Overlays open and with Overlays shut: 2 checks failed. Unit check B3 failed. | `multi.css:2138–2139`: the toolbar keeps its centred place where that clears the rail and card, and otherwise slides right to start just past them. The edge is the same one the Overlays and Map Key cards already use. No width is hard-coded: the CSS `translate` percentage is the toolbar's own width and `cqw` is the pop-up column's. | Toolbar at x 370–729 at 1280×720, clear of the card (to 362), the Overlays card and the lens bar. Checked in Stage 1 (Overhead on, Overlays open and shut) and Stage 2 (Overlays open and shut), at all three sizes. At 1920×1080 the toolbar keeps its centred place (x 557–950; card to 460). |
| **B4** Restart hidden on Step 1; Begin reused the Year-4 woodland | Driver `repair` page: after the skip on Step 1, Restart was hidden. Start Guided Tutorial → Begin opened the opening walk on the **same** Year-4 session. 3 B4 checks failed. Unit check B4 failed. | `tutorial/runner.js:1515 starterWoodlandFresh` (Year 0 and nothing unsaved) and `:1520 scenarioOneUnderWay`. Restart shows when stage progress exists **or** the Scenario 1 starter is open and has moved on (`main.js:1724`). Start no longer reuses an open starter that has moved on: it builds a fresh one (`runner.js:1497–1501`). With unsaved work the usual discard question is asked first. Continue still keeps the running woodland. | Same driver steps: Restart offered. Begin asks the discard question, then the opening walk opens on a new session at Year 0. Two opening walks in all, ending at Stage 1 Step 1, Year 0. Unit check B4 passes. |
| **N1** Item 14 overstated | Review notes | Item 14 rewritten as hypotheses, with the evidence needed before any bridge change | Docs only |
| **N2** Phantom-Continue counted every save slot | Unit check N2 failed | Only loadable or recoverable saves count (`main.js:1873`). Builder saves cannot be told apart without a server change, so they still count (documented under item 3). | Unit check N2 passes |
| **N3** Stage 2 said Space adds rivals while a tick box has focus | Unit check N3 failed | The card says to click *Add to Fell plan*; its "how" says Spacebar adds from the map, and a focused tick box keeps its own Spacebar (`01-reading-releasing.js:310–311`). Native tick-box behaviour kept. | Unit check N3 passes |

Logs kept outside the repository: the before runs (`repair` page and the main journey) and the after runs, per size.

---

## Check results

Checked at `1691f1e1` (repair round 1). The first round was checked at `1124a981` with the same commands.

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
| 4d | New unit checks | `node tests/playtest-fixes-20261217/playtest-fixes.test.mjs` | **19 passed, 0 failed** (13 items + B1–B4, N2, N3). Against `b8e5b455`'s source the six repair checks and the updated I2 fail. |
| 4e | All `tests/*/*.test.mjs` (35 files: 34 on the base plus the new one) | `node <file>` each | **23 files pass, 12 fail**. The 12 fail exactly as on the base, with the same check names and first errors (list below). Nothing new fails. (The first version of this handoff said "36 files, 14 failing"; that was a miscount.) |
| 4f | Intro contract | `node tests/intro-three-page/check-intro-contract.mjs` | 145 checks, 2 failed, both failing on the base too |
| 5 | Browser checks | `CHROMIUM=/usr/bin/chromium-browser DOTNET=<dotnet> TMPDIR=<short> node tests/playtest-fixes-20261217/drive-playtest-fixes.mjs <out> 1280x720 1920x1080 1280x720@1.5` | **150 passed, 0 failed**, exit 0: 50 checks each at 1280×720, 1920×1080 and 1280×720 at 150% (`--force-device-scale-factor=1.5`). Three pages per size: the main journey (now with B2 and B3), the desktop Quit page, and the repair page (B1, B4). Each page has its own events file with no console errors, exceptions, CSP violations, 404s or 5xx. The "animation frames starved" fallback below was logged 3 times. |
| 6 | Scope | `git diff --name-only e563786a..HEAD` | Only `src/Ui/multi/**`, `tests/**`, the launcher's `Core`, `Desktop`, `Tests` and `README.txt`, and this folder. `src/Core` diff: **0 lines** |
| 7 | Privacy | The brief's privacy grep over `git diff e563786a..HEAD` (home-folder paths, Windows user folders, account and mail names) | **0 hits**, re-run after this handoff was committed |
| 8 | Pinned P0 reference | `sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, unchanged |

**About the browser run.** The browser draws the 2.5D stand in software (ANGLE SwiftShader) on this PC's CPU, so one size
takes about 25 minutes. In the Year-4 stand a frame can take seconds, so the tutorial's queued redraw (an animation frame)
can wait longer than a check does. When that happens the driver runs the page's own `renderAll` once and logs it
("animation frames starved"). It never changes the woodland or the tutorial itself. On a real GPU this does not arise.
The Quit checks with the stand-in desktop bridge run on a second, fresh page (`desktop` mode runs only those), and B1/B4 on a third (`repair` mode runs only that one). With no Unity behind the stand-in bridge, the opening walk stays "opening"; the driver presses Cancel in the walk dialog to stand in for the return from 3D.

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
- Repair round 1: `woodland-builder-parity-unlock` REV03-01 now expects `createStarterQuietly(starter)` (the lesson's starter
  plus `freshReplay` when the open starter has moved on) and pins how `starter` is built. The branch still changes no
  progress before the new starter exists, which the check keeps testing.

## What was not tested

- Anything on Windows: the WPF title, the Quit close path through WebView2, and real display scaling.
- Unity: the opening walk under the veil, the Restart walk, item 14.
- Step 8's spotlight (item 8) in a running browser; a unit check covers the code.
- The Space-on-tick-box behaviour noted under item 12 (unchanged; only the card's wording changed).
- B2's engine safeguards: the driver shows the preview working from scheduled, executed and mixed Rack 1 work. It does not
  try a source rack holding only Crop or Habitat marks, because no Core or Extend route code changed in this pass.
- `tests/floating-tutorial-ux/drive-floating-tutorial.mjs` was updated for the narrower card but not run. No other older
  browser driver was run.

## Questions for the owner

1. Item 12: the Stage 2 card now matches today's behaviour (Space on a focused tick box ticks it). Do you still want
   Space to add the rivals from a focused tick box instead? That would mean Space no longer ticks boxes from the keyboard.
2. Item 14: may the next pass add a read-only walk trace in the page server (behind a switch) to collect the evidence
   listed under item 14? Changing the lease or registration should wait for that evidence.
3. Item 1: do you want the Unity player's own splash replaced by the CCF title? That is a separate Unity /
   ProjectSettings task.
4. Restart and Start over a changed Scenario 1 woodland (B4): when the open starter has moved on and holds unsaved work,
   Begin now shows the New Woodland "discard unsaved work?" question before making a fresh one. Is that question
   acceptable there, or should the briefing ask in its own words?
