# Playtest R3 — 2D UI, settings and forestry quotes (builder handoff)

- **Branch:** `feat/multi-2d-playtest-r3-ui-settings-quotes-20261223`
- **Base:** `824805ff75c5b3596425d32d7a94bce9d05b01fd` (origin/integration/2d-sim)
- **Commits:**
  - `3046b975b`: quote bank
  - `852f60af6`: deliverables 1–4, tests and the updated assertions
  - `895f1b981`: main.js import order only, for the theme test's pinned intro imports
  - this handoff commit: docs and screenshots only. The code is identical to `895f1b981`.
- **Builder:** claudeAgent / claude-opus-5-5 / high-fast.
- **Not merged.** Nothing was pushed to `origin/integration/2d-sim` or `origin/main`.
- **Scope:** zero Unity launches and zero Calibration Workbench files. Nothing outside the allowed paths changed (see "Files changed").

Paths below are repo-relative. LAB = `Tools/MultiRackSitkaP1Lab`.

## 1. Scenario 1 briefing timing

**Root cause.** Commit `4b2fdf2f2` ("Route the three-page introduction through the menu…") made the old post-Start briefing ("SCENARIO ONE — Transforming a Sitka Plantation") page 3 of the opening introduction. That had two effects:

- The briefing showed on every load, before the Starting Menu, so before the player had chosen a mode.
- "Start Scenario 1 (Guided Tutorial)" went straight to the loading screen and the opening 3D walk, with no briefing at all.

I sampled every animation frame on base to check this:

- First visit: loading → pages 0–3 (the briefing) → menu.
- After Start: loading screen → walk → Step 1. There was no briefing.
- On reload: the Step 1 card rendered under page 0.

Pages 1–3 are `hidden` in the HTML, so nothing flashes at paint level. The fault is the order.

**Fix:**

- The opening is now page 0 (title and loading bar), page 1, page 2, then "Starting Menu". The pips show 2 dots.
- Page 3 is the briefing. It opens only when `main.js` sends `intro-briefing`, which happens after:
  - **Start Scenario 1**, after the existing discard question when there is unsaved work; or
  - **Restart Scenario 1**, after its confirm question.
- The briefing has two buttons:
  - **Begin Scenario 1** (`data-briefing-begin`, focused) runs the old start path: loading screen, then the opening 3D walk.
  - **Back** (`data-briefing-back`, or Esc) returns to the Starting Menu exactly as it was. No walk starts and nothing restarts.
- "Continue Scenario 1" (stored progress) never shows the briefing.
- Files: `multi.html`, `intro/intro.js`, `main.js` (`openBriefing`, `onBriefingBegin`, `onBriefingBack`, `startGuidedScenario`).
- I added no new "2.5D Woodland Map intro" step.

The drive pins the order with frame samples (`tests/playtest-r3-20261223/drive.mjs`, sections 2, 4, 7 and 10):

- the briefing is never visible before the Start click;
- the briefing comes before the walk registration, the loading screen and any tutorial card;
- there is no briefing on a reload with stored progress;
- the briefing shows after Restart, and its Back restarts nothing.

## 2. 3D return toast and a working "Check my marks"

**Toast** (`walk.js` `returnToast`, `toast`, `showToast`; `#walk-toast` and `#walk-toast-live` in `multi.html`; CSS in `multi.css`):

- **Wording**, for example "3 draft marks arrived from your 3D walk of Rack 1. Nothing was approved or felled."
  - With removals it adds " N marks were removed."
  - With nothing returned: "Back from your 3D walk of Rack 1. No draft marks came back."
  - The 2.5D variant: "N draft marks added in 2.5D to Rack 1. …"
- **Timing:** shown for 3.4 s, then a 0.45 s fade. With `prefers-reduced-motion` there is no fade; it stays for the same total time and is then removed.
- **Never in the way:** `pointer-events: none`. It never takes focus, and the `#walk-banner` notice is not opened.
- **Screen readers:** the toast itself is `aria-hidden`. The text goes to its own polite live region (`#walk-toast-live`, `role="status"`). A dedicated region was needed: the page-wide `announce()` is debounced, and the next page announcement swallowed the toast text (seen in the drive).
- **Waits for the loading screen:** Scenario 1's opening walk returns while the loading screen is still up, so the toast and its timer wait until the screen is down. Before this, the toast faded unseen.
- **Persistent notices are unchanged:** cancelled, expired, "Walk ended…" and errors still use the notice the player dismisses.
- **Tree-by-tree detail:** stays in the Work Plan's "Draft changes from your 3D walk" list (`showChanges`).
- **Copy clean-up:** "Draft Return Receipt" is gone from all player copy.
  - `draft-review` now says "Compare the marks you made in Rack 1 with the proposed removals."
  - The 2.5D receipt heading is now "Draft changes from marking in 2.5D".

**Check my marks** (`stand-metrics` has `checkMarks: true`):

- **First press** (`data-tutorial-check-marks`) does three things:
  - pins each mark on the 2.5D map (`.mark-check-pin` labels such as "R1-99 · Crop Tree", drawn by `map/view25d/adapter.js`);
  - centres and zooms the map on the pins (`main.js` `hooks.focusMarkCheck`; `FOCUS` gained the optional `spanM` and `aimAboveM`, documented in `map/contract.js`);
  - says what it checked, for example "Checked the 3 marks that came back from your 3D walk: R1-99 (Crop Tree), R1-93 (rival to fell), R1-122 (Habitat Tree). They are pinned on the map, and still only a draft."
- **Then** the same button becomes **Continue**. Until the check runs, Continue is not offered (`runner.js` `readReady` → `markCheckDone`).
- **Presentation only:** it never marks or unmarks a tree.
- **Source of the marks:** `tutorial/checks.js` `marksToCheck(view, walkReturn)` compares the last walk's returned changes (kept per tab in `sessionStorage` `ccf.multi.walk-return.v1`) with the marks that exist now. Engine IDs only.

Edge cases. The player is never stuck and no button does nothing:

| Case | What the check says / does |
|---|---|
| Marks returned | Pins and names the returned marks still on those trees. |
| Some undone since | Pins the rest and adds "N marks from the walk have been undone or changed since." |
| All undone | "…been undone or changed since, so there is nothing to check." Then Continue. |
| Walk returned nothing | "No draft marks came back from your 3D walk, so there is nothing to check…" Then Continue. |
| No 3D walk (no desktop app, 2.5D fallback) | Pins and lists the Rack 1 draft marks there are now, or says there are none yet. Then Continue. |
| Reload between return and check | The tab's `sessionStorage` record still matches the woodland session, so the walk's marks are checked (drive section 7). |
| Load / Restart / another woodland | The record's `sessionId` no longer matches, so it falls back to the current Rack 1 marks. Pins clear when the session changes (`resetSessionUiState`) or the step changes. |

## 3. Teaching depth, the 2D→3D handoff and the post-3D Overhead beat

All copy is in `tutorial/lessons/01-reading-releasing.js`, and the runner support is in `tutorial/runner.js`.

- **`walk-mark` before the walk**, the wrap-up: "Here is what you marked in the first half of Rack 1. Next, step into 3D to see your marks at eye level and work the second half of Rack 1: 4 more Crop Trees, each with at least one rival. Choose Walk This Rack in 3D."
  - A live recap line follows, built from engine counts (`firstHalfRecap`), for example "Your first half of Rack 1 · 5 Crop Trees · 5 rivals to fell · Habitat Tree protected".
  - The 3D-only instructions ("press Esc…", "amber rings appear…") moved to a new `afterWalk` card. It shows once the second half is open, after a 3D walk or "Mark it on the Woodland Map instead".
  - The no-3D route is unchanged: the "Mark it on the Woodland Map instead" link, and the 2.5D `overhead` card when there is no desktop host.
- **`crop` why:** "Foresters often look for three signs in a Crop Tree: a straight stem, a place among the tallest trees around it (dominant height) and a full, balanced crown. … There is rarely one right tree. Weigh these signs against each other: choosing is a forester's judgement."
- **`mark` why:** "Rivals in the main canopy, about as tall as your Crop Tree, compete with it most directly for light. To judge one, weigh how close it stands (crowding distance), how much its crown overlaps yours and how much it shades your tree. … Foresters can disagree about which rival to remove first: it is a judgement, not one right answer."
  - This is standard crown-thinning practice (competitors in the main canopy are the ones released against). The copy claims nothing the map cannot show.
- **New read step `overhead-scan`** sits between `walk-mark` and `draft-review`, so before Extend Treatment. It is titled "Scan Rack 1 from overhead."
  - It names the real control: button **Overhead (T)** (`#view25d-overhead`), key **T**, which centres on the selected tree if there is one. **R** resets the view. I checked both in `main.js`.
  - The gold page cue points at the Overhead button. Continue moves on. It has an encyclopedia link (`crop-trees`).
  - **Migration:** `skipIfAlreadyPast` plus `migrateDoneIf: FIRST_THINNING_DONE`. Stored progress on `draft-review` or later stays where it is, and the new step counts as passed. A player still on `walk-mark` meets the new step next. A finished Stage 1 stays finished. Unit-tested (`unit.test.mjs`); the drive seeds an older entry (section 9).

## 4. Setting: auto-switch to Fell

- **Where:** Settings & Controls, after Stand Inspection Contrast (`multi.html`).
- **Control:** a `role="switch"` checkbox with an `aria-describedby` helper. Space toggles it (checked in the drive).
- **Label:** `Auto-switch to Fell after marking a Crop Tree`
- **Helper:** `Automatically switches your 3D spray canister to Fell (Orange) after marking a Crop Tree so you can release its rivals right away.`
- **Storage:** `localStorage['ccf-auto-fell-after-crop'] = 'on' | 'off'` (`store.js` `readAutoSwitchToFell` / `saveAutoSwitchToFell`). Default ON. Blocked or corrupt storage reads as ON, and a blocked save applies for that session only.

### Bridge JSON contract (additive)

The desktop launcher's `ccf-walk-rack-3d` postMessage is **unchanged**. Its keys are still `type, bridgeUrl, rackIndex, observeOnly, walkKind[, tutorialStage]`. The preference travels only over the bridge HTTP API (`api/unity-bridge/…`).

1. **Status:** `GET status` now ends with `"walkPreferences": true`. The page sends preferences only to a server that says this, because the server refuses unknown request members.
2. **Walk registration:** `POST walk` (page → server) gains an optional `preferences` member:

   ```json
   { "rackIndex": 0, "fence": { "…": "…" }, "walkKind": "rack", "mode": "mark", "objective": { "…": "…" },
     "preferences": { "autoSwitchToFellAfterCropMark": false } }
   ```

   - **Omitted or `null`** means the default: `autoSwitchToFellAfterCropMark: true`.
   - **Validation** returns 400 with the usual refusal for any of these: `preferences` is not an object (`true`, `[]`, `"yes"`, `1`); it has any other member; or the flag is not a boolean.
   - Declared on `WalkRequest` (`MultiApi.Walk.cs`); checked by `WalkPreferencesProblem` (`MultiApi.UnityBridge.Live.cs`).
3. **Walk reply** (contract-2 / live walks, `GET`/`POST walk`): `"preferences": {"autoSwitchToFellAfterCropMark": <bool>}` comes **last**, after `progress`. Older readers see the same leading fields. Legacy contract-1 replies are unchanged.
4. **Where Unity should read it:** in `rack-snapshot`, as `walk.preferences`.

   ```json
   "walk": { "walkId": "…", "mode": "mark", "walkKind": "rack",
             "preferences": { "autoSwitchToFellAfterCropMark": true } }
   ```

   For a future Unity pass, read `snapshot["walk"]?["preferences"]?["autoSwitchToFellAfterCropMark"]` and treat a missing value as `true`.

**What the current Unity client does with an unknown field.** I read this only and changed nothing in `Assets/**`. The base commit's `Assets/ForestPrototype` has no bridge client. The newest client is on `origin/feat/unity-3d-playtest-r2-panel-rings-tablet-20261223` @ `5ad54f2b0`, in `Assets/ForestPrototype/Bridge/RackSession.cs`:

- `Request()` parses every reply with Newtonsoft `JObject.Parse(…, new JsonLoadSettings { DuplicatePropertyNameHandling = DuplicatePropertyNameHandling.Error })` (lines 195–196).
- After that it reads only named keys:
  - walk reply: `mode`, `walkKind`, `observeOnly`, `state`, `rackIndex`, `walkId` (lines 207–226);
  - snapshot: `fence`, `rack`, `bufferM`, `walk.walkId`, `walk.mode`, `walk.walkKind`, `workPlanApproved`, `observeOnly`, `objective`, `progress`, `rivalsOf`, `trees` (lines 316–337).
- So an extra `preferences` member is parsed and ignored. Only a *duplicate* property name would throw, and `preferences` is added once.
- The postMessage is untouched, so the launcher's strict check (`Tools/CcfUnifiedLauncher/Core/RackWalk.cs`, outside scope, not edited) sees no change.

## 5. Forestry quote bank (commit `3046b975b`, wiring adjusted in `852f60af6`)

- **Data:** `LAB/src/Ui/multi/forestry-quotes.js` exports `FORESTRY_QUOTES`, a frozen array of `{ text, attribution }`. To add a quote, add one entry; no other code changes. It is registered in `MultiRoutes.cs`, `SitkaP1.Ui.csproj` (EmbeddedResource) and the module graph (53 modules, PASS).
- **Seed:** one entry. "It is the creative task of a silviculturist to figure out how to turn the laws of forest life into the principles of forest management." — G. F. Morozov.
- **Where it shows:**
  - one `figure[data-forestry-quote]` on the loading screen (`#opening-veil`), which also serves as the 2.5D↔3D transition screen during walks;
  - one on intro page 0.
  - Placement is top right, in small italic Newsreader over a soft corner vignette. The drive checks it is clear of the title lockup, the progress bar, page 0's Continue and `#walk-dialog`.
- **Choosing a quote** (`intro/intro.js` `chooseQuote`):
  - The first launch ever shows Morozov, using the flag `localStorage['ccf.multi.forestry-quotes.v1'] = {"firstShown":true,"last":"…"}`.
  - After that the choice is random, never the same quote twice in a row (with two or more quotes).
  - Blocked or corrupt storage counts as a first launch, and this page keeps its own copy for rotation.
  - A quote removed from the bank rules nothing out.
  - A screen that is already showing keeps its quote; only a screen coming up picks a new one.
- **Import-free intro.js:** `main.js` passes the bank in as its first statement (`useQuoteBank(FORESTRY_QUOTES)`). This keeps the intro contract's "intro.js has zero imports" rule.
- **Timing caveat:** with only static imports, module code runs once the whole module graph has loaded. The quote therefore appears at the same moment as the title painting, which also comes from `intro.js`. That is still before the first woodland read and the loading bar's progress.

## Tests

The environment rules from the packet were followed:

- dotnet run from LAB (SDK 8.0.133 via `global.json`), with `.p0ref` copied in and not committed;
- real node 26.15.1 with `NODE_OPTIONS=--no-warnings`;
- `/usr/bin/chromium` headless; ANGLE `gl` for the WebGL drive (`CCF_ANGLE=gl`);
- a short `TMPDIR`;
- every server on an ephemeral loopback port;
- no suites run in parallel.

### Commands and results

| Command (from LAB) | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` (clean, `--no-incremental`) | 0 warnings, 0 errors (base: 0/0) |
| `node build/2d-gate/module-graph.mjs` | PASS, 53 modules (base baseline recorded first: PASS, 52) |
| `node --test tests/playtest-r3-20261223/unit.test.mjs` | 16/16 pass |
| `CCF_ANGLE=gl node tests/playtest-r3-20261223/drive.mjs` (1920×1080 and 1280×720, real bridge walk, stubbed `window.chrome.webview`) | 86/86 pass, 43 per viewport (on `895f1b981`) |
| `dotnet run --project tests/UnityBridge.Tests -c Release` | Fails at the pre-existing "registered POST inventory" check on base too (Program.cs:150), before LiveMarkingTests runs. In scratch copies of base and `852f60af6` with only that one line neutralised, everything passes on both; LiveMarkingTests goes from 1794 checks (base) to 1802. `895f1b981` changes no C# |

**Deliberate-break runs.** Each was restored with `git checkout` afterwards, and both suites passed again.

- **Unit:**
  - adding `autoSwitchToFellAfterCropMark` to `walkMessage`;
  - letting `chooseQuote` repeat the last quote;
  - dropping `skipIfAlreadyPast` from `overhead-scan`.

  Result: 3 tests fail ("walk preferences go in the HTTP registration only…", "never the same quote twice in a row", "older stored progress migrates…").
- **Drive:**
  - Start Scenario 1 skipping the briefing, which is base behaviour: fails at "Timeout waiting for briefing after Start".
  - Dropping `checkMarks: true` and setting the toast to 340 s: fails at "stand-metrics offers Check my marks…". The toast-only mutant was not run separately, because the earlier failure stops the drive.

### Existing related tests (base `824805ff` vs `895f1b981`)

The failure lists are identical on base and `895f1b981`, file by file.

These pass on both: walk-rack/walk.test, walk-rack/flow-a.test\*, tutorial-stage1-ladder, tutorial-s1-50yr/stages\*, wave3-stage1-tutorial\*, b11 controls, theme, playtest-camera-rack1-recovery, playtest-ch1-ch2-fixes, s1-final-behaviour/history-progress, wave2-stand-inspection, encyclopedia\* and tutorial-ch3.

\* These have assertions that changed for a legitimate reason, and I updated them:

- flow-a: the receipt test now checks the toast wording;
- stages and wave3: the card order includes `overhead-scan`;
- wave3: the pinned `crop.why` text, and 30 control icons (the new step names key T);
- encyclopedia: the card order;
- intro-three-page contract: the page-2 "Starting Menu" button, 2 pips and the briefing's buttons;
- UnityBridge LiveMarkingTests: the status keys, five bad-preference registrations, reply/snapshot `preferences` true/false.

One product fix came from a test: `theme.test` imports `intro.js` with a stub document that has no `getElementById`, so the quote code now checks for the DOM method rather than for `document`.

**Pre-existing failures.** These fail identically on base and HEAD:

- wave4-stage1-fixes (2);
- stage1-playtest-polish (P01–P05, P09);
- b11 stands (1);
- s1-starter-wolf-tree mark-wording (2);
- intro-three-page contract: the 13 "wording:" checks only;
- playtest-fixes-20261217 (I5, I6, I11, F2);
- wave4-cleanup (1, stem form key);
- time-safety-shortcuts (T02, T04);
- demo1-builder (U04, S04, W04);
- tutorial-planting/chapter2 (TypeError 'title');
- UnityBridge.Tests "registered POST inventory".

## Screenshots

All are in `screenshots/` at 1920×1080 and 1280×720, taken by the drive on `895f1b981`, and I looked at every one:

- `01-loading-quote-*`: loading screen (intro page 0) with the Morozov quote.
- `02-briefing-after-start-*`: the briefing after Start Scenario 1.
- `03-settings-toggle-*`: Settings & Controls with the new switch.
- `04-transition-3d-quote-*`: 3D transition screen with the quote and the walk dialog.
- `05-toast-check-marks-*`: toast plus Check my marks, with three pins centred and zoomed.
- `06-overhead-beat-*`: the Overhead beat card with Overhead (T) on.

## Not tested / open

- **Unity:** not launched. No Unity build reads `preferences` yet, and Unity behaviour with the new field was checked by reading code only.
- **Playwright drivers:** Playwright is not installed here, so `tests/walk-rack/drive-flow-a.mjs`, `tests/intro-scen1-order/*` and `tests/s1-save-continuity/*` were not run (on base or HEAD). `drive-flow-a.mjs` still expects:
  - the 4-page opening;
  - the "3D Draft Return Receipt" banner;
  - `draft-review` straight after `walk-mark`.

  Those assertions are stale and need updating where Playwright is available.
- **Real-world checks not done:** a real screen reader, the Windows desktop host / WebView2, and reduced motion. Reduced motion is covered by code and CSS only, not observed.
- **Rendering quirk (not from this branch):** in the 2.5D screenshot, R1-122's model looks sparse under its pin.
