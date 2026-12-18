# Independent reviews: Management and Launcher playtest fix pass

Branch `feat/ccf-mgmt-launcher-playtest-fixes-20261217`, base `e563786a1e17c20f31dd64645d8fe101db927d1f`. The build handoff is `BUILD-HANDOFF.md` in this folder.

## Summary

| Round | Commit reviewed | Reviewer | Verdict |
|---|---|---|---|
| Review 1, whole branch | `b8e5b455cf25184e4ced8043ca2b29118372f41d` | GPT-6.3 Astra, high, fresh read-only thread | NEEDS CHANGES, 4 blocking, 3 notes |
| Re-review 1, repair round 1 (`b8e5b455..45162c0c`) | `45162c0c522e4d539b19cc33363982dbffec04bf` | GPT-6.3 Astra, high, fresh thread | NEEDS CHANGES, 2 product blockers and 2 lenient checks |
| Re-review 2, repair round 2 (`45162c0c..02451df6`) | `02451df6a2d5893f03f8b30df66b10774938034e` | GPT-6.3 Astra, high, fresh thread | NEEDS CHANGES, 2 blocking, 1 note |
| Re-review 3, repair round 3 (`02451df6..991c48c5`) | `991c48c56ce7b5174975f84bb4b1d6adeddc43f8` | GPT-6.3 Astra, high, priority tier, fresh thread | **APPROVED**, 0 blocking, 1 note |

- **Builder:** Claude Opus 5.5 at high effort wrote every round. Round 3 ran in fast mode.
- **Reviewer:** each review was a different model family from the builder. The host reported `gpt-6.3-astra` as the model that actually ran, every time.
- **Repair rounds:** the task packet allowed one. The owner approved round 2 and round 3 explicitly.
- **Branch status:** the approved branch was pushed to origin on 2026-12-18 with the owner's approval, and has not been merged.

The reports are recorded below as returned, with two changes for this record:

- Links to the reviewers' local worktrees are shortened to paths inside the repository.
- Each reviewer's own evidence files lived in a temporary folder outside the repository and are not kept. They are marked *(external, not kept)*.

**Not verified by any review:** native Windows (WebView2 and WPF, a real window closing, real display scaling), the Unity player, and the post-review 3D walk crash (item 14).

---

## Review 1: `b8e5b455`, NEEDS CHANGES

**Reviewed commit** `b8e5b455cf25184e4ced8043ca2b29118372f41d`
**Base** `e563786a1e17c20f31dd64645d8fe101db927d1f`
**Verdict** Four blocking findings and three notes.

### Blocking findings

#### B1: Quit can discard unsaved progress without confirmation

**Files** `multi/main.js:1812`, `MultiApi.History.cs:152–159`, `multi/api.js:782`, `Desktop/Home.xaml.cs:260–271`

**Reproduce**
1. Begin Scenario 1 with the desktop bridge attached.
2. Return from the opening walk.
3. Skip to Review, advancing to Year 4.
4. Open Menu and choose Quit.

**Expected** A confirmation warns that four years of unsaved progress will be lost.

**Actual** Quit immediately posts `ccf-quit-app`. Comparing the page state with the server's read-only view:

| State | Year | Unsaved progress |
|---|---:|---|
| Management page | 4 | false |
| Server | 4 | true |

The skip response omits `hasUnsavedProgress`, so the page keeps its earlier value. The new launcher close path then skips its own confirmation.

**Required repair** Keep the unsaved indicator authoritative after skip operations, and make sure Quit cannot bypass confirmation when the indicator is stale. Add a regression test that performs an actual skip before quitting.

#### B2: Extend Treatment becomes unavailable immediately after executing Rack 1

**Files** `tutorial/lessons/01-reading-releasing.js:324–350`, `panels/work-plan.js:474–477`, `tests/playtest-fixes-20261217/drive-playtest-fixes.mjs:365–381`

**Reproduce**
1. Enter Stage 2 at Year 4.
2. Mark two competitors for removal in Rack 1.
3. Open Extend and confirm a Rack 2 proposal appears.
4. Approve and execute the Rack 1 Work Plan.
5. Try to extend that treatment before advancing another year.

**Expected** Extend remains available for the valid current-year treatment.

**Actual**

| Stage 2 state | Extend |
|---|---|
| Two pending removals | Enabled |
| Approved plan | Enabled |
| Two executed removals | **Disabled** |

Execution moves the tutorial to `advance2`, which lacks the Extend flag. A read-only engine preview requested at that point returned `ok`, source window `AfterFelling`, two executed Rack 1 removals and two proposed removals for the target.

The builder correctly identified the tutorial guard but fixed only part of the reported problem. The engine already supports current-year scheduled, executed and mixed removals. Persistent Crop and Habitat marks alone correctly remain insufficient. The new browser check passes before anything is executed, so it misses this failure.

**Required repair** Keep valid current-year treatments available after execution, and keep the existing engine eligibility and acceptance safeguards intact.

#### B3: The compact tutorial card is covered by the map toolbar

**Files** `multi/multi.css:1618,1689,2128–2140,2727–2731`, `tests/playtest-fixes-20261217/drive-playtest-fixes.mjs:284–295`

**Reproduce**
1. Use 1280×720.
2. Reach Stage 1 Step 8.
3. Turn on Overhead and open Overlays with Habitat Candidates on.

**Expected** The tutorial instructions and the map controls are both readable.

**Actual** The Active Rack / Reduce crown opacity / Overhead toolbar covers lines of tutorial text. It also overlapped the bottom of the longer Stage 2 card. *(Screenshots external, not kept.)* The new layout test checks the lens bar and zoom controls but not `#view25d-tools`, so it passes with this visible obstruction.

**Required repair** Account for the toolbar when positioning the card and pop-ups. Test long tutorial steps with Overlays open and closed.

#### B4: Restart is missing while the first tutorial step is active

**Files** `multi/main.js:1722`, `tutorial/curriculum.js:102–103`, `tutorial/runner.js:1495–1518`

**Reproduce**
1. Begin Scenario 1 and return from the opening walk.
2. Stay on Stage 1 Step 1.
3. Skip to Year 4 without pressing the tutorial's Continue button.
4. Open Menu.
5. Choose the available Start Guided Tutorial action and Begin again.

**Expected** Restart Scenario 1 is available and creates a fresh Year 0 woodland.

**Actual** Restart is hidden because no tutorial step has been completed. The apparent Start action sends another opening walk for the **same Year 4 session**; the session identifier did not change.

**Required repair** Base restart availability on the running Scenario 1 woodland as well as on recorded tutorial progress.

### Notes

**N1: the item 14 diagnostic contains unsupported conclusions.** Files: `BUILD-HANDOFF.md:239–263`, `multi/walk.js:163–168`, `MultiApi.UnityBridge.cs:127–138`, `Core/WalkRegistration.cs:42–64`. The 60-second lease and advertised 15-second heartbeat are confirmed, but the proposed explanation needs qualifying:
- A replacement walk in the `opening` or `walking` state is adopted by `show(walk)` before the ID comparison, so the stated changed-walk message is not guaranteed.
- Registration holds no lease, so extending an opening lease would not cover time spent before acquisition.
- Launcher cancellation is best effort and depends on identifying the same registered walk.
- No launcher logging exists that establishes the claimed lease diagnostics.
- The claim that Year 8 necessarily gives Unity a heavier workload is unverified.

Keep the explanations as hypotheses, and name the diagnostic evidence needed before changing the bridge.

**N2: the save-list check treats every slot as Scenario 1 evidence.** Files: `multi/main.js:1847–1856`, `tutorial/curriculum.js:83–87`, `MultiApi.Saves.cs:32–99`. The new logic counts all slots, including unrelated builder saves, incompatible saves and corrupt entries. A player with stale Scenario 1 progress and only an unrelated save will still see Continue Scenario 1.

**N3: the Stage 2 Spacebar instructions are misleading.** Files: `tutorial/lessons/01-reading-releasing.js:310–311`, `multi/main.js:3571`. After clicking a competitor checkbox, Space toggles that checkbox, but the tutorial suggests Space adds competitors to the Fell plan. Keep the native checkbox behaviour and fix the wording.

### Verified working

- Title alignment and stagger in Chromium, including the opening veil.
- Desktop Quit visibility, and Quit hidden in an ordinary browser.
- Confirmation and cancellation for unsaved tree marks.
- No phantom Continue with stale tutorial progress and zero saved slots.
- Explicit Year 4 Save → fresh process → Continue → Load.
- A named Year 4 save survived Restart and loaded again.
- Restart after tutorial progress returned to Stage 1 Step 1, Year 0.
- The opening and Restart walks posted observe-only messages with `walkKind: "intro"` and `rackIndex: 0`.
- Scenario 1 briefing wording, the hidden inspection controls, `I`, middle-click and the controls card changes.
- Step 8 highlighted Show Crop Candidates while Habitat Candidates stayed enabled.
- Compact typography and blocking of Ctrl+wheel and keyboard zoom.
- The concise Skip to Review confirmation and the Results panel opening automatically.
- Tab cycling after competitor selection and Add to Fell plan, matching the actual Year 4 candidate list.
- Save-slot text entry and native Tab navigation.
- Launcher source validation, the strict Quit message shape and the existing B09 argument construction, by inspection.
- No changes to protected engine, Unity, package or reference paths.

### Verification performed

| Check | Result |
|---|---|
| `git checkout --detach b8e5b455…` and `git rev-parse HEAD` | Exact match |
| `git rev-list --count e563786a..HEAD` | 13 commits |
| `git diff --stat e563786a..b8e5b455` | 29 permitted files |
| `git diff --check e563786a..HEAD` | Clean |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| Stock browser driver, desktop-only, three requested viewports | 15 passed |
| Independent Chromium journeys, 1280×720 and 1920×1080 | Completed both |
| Independent 1280×720 at 150% | 34 checks passed |
| Independent extended 1280×720 journey | 34 checks passed; additional probes exposed the blockers |
| Independent 1536×864 at 125% | 32 checks passed; executed-treatment defect confirmed |
| Pinned DLL SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

**Verification limits.** The independent extended journeys suppressed WebGL geometry draw calls to avoid slow software rasterisation; Chromium still ran the real interface, CSS, input handling, tutorial logic and server requests. Native Windows WebView2 and WPF behaviour, rendered forest geometry, real Unity walks and the reported second-review Unity failure were not verified. No product or test files were edited and no commits were created.

NEEDS CHANGES

---

## Re-review 1: repair round 1 at `45162c0c`, NEEDS CHANGES

**Reviewed commit** `45162c0c522e4d539b19cc33363982dbffec04bf`
**Range** `b8e5b455..45162c0c`: six commits, nine files.

The original four reproductions now pass. Two player-facing blockers remain, and two regression assertions can pass despite broken behaviour.

### BLOCKING, B1: a delayed Quit can discard newer unsaved work

Files: `multi/main.js:1814–1837`, `multi/dialogs/saves.js:25–37`.

**Reproduction**
1. Begin Scenario 1 and return from the opening walk.
2. Choose Quit with a clean woodland, holding back the successful woodland-options response.
3. Wait 16 seconds and try Quit again.
4. Return to the woodland and mark a Crop Tree.
5. Release the original response.

**Expected** A stalled check produces a confirmation within a bounded time, and an obsolete response cannot authorise quitting after a later edit.

**Actual** Neither Quit attempt got an answer. The Crop mark then set the page and server flags to `true`. Releasing the old response produced:

| Observation | Result |
|---|---|
| Server unsaved | `true` |
| Page unsaved | `false` |
| Confirmation open | `false` |
| Desktop message | `ccf-quit-app` |

The launcher suppresses its own confirmation at `Desktop/Home.xaml.cs:257–271`. The new request needs a timeout covering both response headers and body. A late answer must be ignored if the woodland or its revision has changed, and an unchecked older response must not overwrite the current page flag. An immediate network rejection correctly opened the confirmation.

### BLOCKING, B4: saved Year 0 edits are mistaken for a fresh starter

File: `tutorial/runner.js:1497–1522`.

**Reproduction**
1. Begin Scenario 1 and stay on Stage 1 Step 1.
2. Turn on Crop Candidates, select a tree and mark it as Crop.
3. Save the woodland to a named slot.
4. Choose Start Guided Tutorial → Begin.
5. Return from the opening walk and reopen the menu.

**Expected** Begin creates a fresh starter, the existing named save remains available, and Restart recognises the edited woodland.

**Actual** The second opening walk used exactly the same session ID and plan revision `1`. Restart was hidden when the menu reopened. The named save remained valid.

`starterWoodlandFresh` treats "Year 0 with no unsaved changes" as an untouched woodland, but saving clears the unsaved flag without undoing the mark. Use evidence of an untouched starter when deciding whether it can be reused, and add a regression check covering a saved Year 0 mark or plan.

### BLOCKING: the B2 regression assertion accepts an executed-only preview as mixed

File: `drive-playtest-fixes.mjs:585–587`.

**Reproduction** Evaluate the existing predicate with two executed removals, one new pending removal, and an unchanged preview that contains only the original two removals.

**Expected** Failure, because the pending removal was ignored.

**Actual** The predicate returns `true`, because it allows equality through `mixed.source.removed >= executed.source.removed`. The real engine returned three removals in this journey. Assert that the distinct pending removal increases the source count and that the preview covers both treatment windows.

### BLOCKING: the B4 regression assertion accepts a silent discard

File: `drive-playtest-fixes.mjs:332–337`.

**Reproduction** Evaluate the existing assertion with `next === 'walk'`, a new session ID and Year 0, after the unsaved Year 4 skip.

**Expected** Failure, because the required discard question never appeared.

**Actual** The assertion returns `true`. The question is logged and answered if it appears, but its presence is never required. Require `next === 'discard'`, and exercise Cancel before accepting the discard.

### Verified repairs

| Item | Independent result |
|---|---|
| B1, original skip → Quit | PASS. Page and server both reported unsaved; Keep playing received focus and nothing was posted. |
| B1, refusal payload | PASS. An invalid skip returned HTTP 409 with `hasUnsavedProgress: true`. No launcher or Unity client reading the skip route was found. |
| B2, scheduled, executed and mixed | PASS. Rack 2 proposals held 2, 2 and 3 removals. Extend stayed enabled on `advance2`. |
| B2 safeguards | PASS. Crop alone and Crop plus Habitat were refused. Year 5 refused the previous treatment. Accepting the Year 4 preview returned `ExtendTreatmentPreviewStale`. |
| B3 layout | PASS. Stage 1 Step 8 and Stage 2 Step 3 cleared the toolbar, Overlays, Map Key, mini-map and lens bar at all three requested sizes. |
| B4, original Year 4 | PASS. Restart appeared; Begin asked before discarding and opened a new Year 0 session. |
| B4, fresh launch and named save | PASS. A fresh Begin reached the opening walk with no extra prompt. A confirmed Restart kept the named save. |
| N1 | PASS. Item 14 lists hypotheses and the evidence needed. |
| N2 | PASS for corrupt, incompatible, missing, recoverable and valid slot combinations, using injected list responses. The documented limitation for unrelated loadable saves remains. |
| N3 | PASS. Native Space unticked and re-ticked the focused competitor checkbox, and the wording matches. |
| Unlock parity | PASS. The revised expectation keeps the deferred-progress protection. |
| Scope | PASS. Nine permitted repair files, an empty Core diff, a clean working tree. |

### Checks run

- Pinned DLL hash matched. The Release build had 0 warnings and 0 errors.
- Unlock parity passed 21 of 21. The original desktop repair journey passed 9 of 9.
- Each layout journey passed 16 of 16. The slot-list journey passed 9 of 9.
- The extended 1280×720 journey recorded 38 passes and one expected console-gate failure, caused by the reviewer's deliberate HTTP 409 eligibility probe. The 150% journey passed 32 of 32.
- Both faulty assertion predicates evaluated to `true` when tested independently.

The reviewer's probe scripts and logs are external, not kept.

**Verification limits.** The Chromium probes used the real UI server and browser controls, with WebGL draw calls suppressed to speed up software rendering. The layout checks measured real DOM geometry and reached the tutorial steps through seeded local storage. Desktop messages used the stand-in bridge. Windows WebView2, Unity, full stand rendering and real Windows scaling were not verified. No tracked files were changed.

NEEDS CHANGES

---

## Re-review 2: repair round 2 at `02451df6`, NEEDS CHANGES

**Reviewed commit** `02451df6a2d5893f03f8b30df66b10774938034e`
**Scope** `45162c0c..02451df6`: three commits, nine files.

**Two blocking findings remain.** The original four reproductions are fixed, but further testing exposed an obsolete Quit request and a remaining false-positive path in the B4 driver.

### BLOCKING, F1: Quit can close the simulator after returning to the woodland

Files: `multi/store.js:261–265`, `multi/main.js:1738`.

**Reproduction**
1. Open a clean Scenario 1 woodland.
2. Open the Starting Menu and click Quit.
3. Hold back the server's clean options response.
4. Click Back to the woodland.
5. Release the response before the five-second timeout.

**Expected** Returning to the woodland supersedes the pending Quit, and no desktop Quit message follows.

**Actual** The page posted `ccf-quit-app` without confirmation. This also happened after closing and reopening the menu. One run released the response after 361 ms.

`quitDecision` only considers the menu state when the woodland has changed, so closing the menu leaves the pending check current and the launcher gets permission to close. Invalidate and abort the pending Quit when `closeStartMenu` runs, and make sure the old request stays superseded if the menu reopens before its response arrives. No unsaved data was lost in this reproduction; the blocking issue is an obsolete request authorising an unexpected exit.

### BLOCKING, F4: the driver accepts a silent discard on the second Begin

File: `drive-playtest-fixes.mjs:353–359`.

**Reproduction** The real B4 assertion block was run with made-up browser observations and the committed predicates:

| First Begin | Second Begin | Confirmation clicks | Driver result |
|---|---|---|---|
| `discard` | `discard` | Cancel, confirm | PASS |
| `walk` | — | None | FAIL |
| `discard` | `walk` | Cancel only | **PASS** |

**Expected** Both Begin attempts must show the discard question, and the second must get explicit acceptance before the fresh walk.

**Actual** Line 354 clicks confirm only if the question appears. If the second Begin silently discards the woodland, all four B4 assertions still pass. Require `beginOverUnsavedAsked(again)` to pass before clicking confirm, and add the `discard → Cancel → walk` negative case to the unit checks. The real product journey passed; this finding is about the driver's ability to detect a regression.

### NOTE: the F1 driver overstates its coverage of overlapping requests

Files: `drive-playtest-fixes.mjs:414–422`, `BUILD-HANDOFF.md:329`. The driver waits for the first timeout and cancels its question before issuing the second Quit, yet the handoff says the second click aborted the first. An independent overlapping-request probe confirmed the code itself works: the first request aborted after 169 ms and the second timed out at 5,000 ms.

### Verified behaviour

| Area | Independent result |
|---|---|
| F1, original delayed-reply race | PASS. Double Quit, Crop Tree mark, release: both unsaved flags stayed true and no Quit was posted. |
| F1, stale response arriving in time | PASS. Released 385 ms and 420 ms after the edit: no Quit and no stale flag overwrite. |
| F1, stalled response body | PASS. Headers at 864 ms, abort at 5,000 ms, Keep playing focused. |
| F1, request failure and clean Quit | PASS. A failure asked safely; a clean Quit posted once with no prompt. |
| F2, untouched starter | PASS. Opening walk with no question; a repeated Begin reused the untouched starter session. |
| F2, edited and saved Year 0 | PASS. Restart offered; Begin created a different session at Year 0 with plan revision 0. The named save stayed loadable and byte-identical. |
| F2, other edit kinds | PASS. A Habitat mark, pending work, an approved plan, an executed plan and a time advance all failed the freshness check against real server views. |
| F2, Cancel behaviour | PASS. Begin and Restart showed the requested wording with Cancel focused. Cancel preserved the session, the complete server view and the named save hash. |
| F3, mixed Extend | PASS. Real Year 0 and Year 4 previews went from two executed removals to three mixed removals; made-up "pending ignored" inputs failed. |
| F4, real Year 4 journey | PASS. Correct discard question; Cancel kept the woodland; accepting opened a fresh Year 0 session. |
| `chooseScenarioOne(options)` | PASS. All production callers inspected; default and explicit options are compatible. |
| Scope | PASS. Nine permitted files, clean diff check, no Q1 or Q2 implementation, no unrelated changes. |

### Checks run

- Pinned DLL SHA-256 matched. .NET 8.0.134 Release build: 0 warnings, 0 errors.
- The committed `repair` browser driver passed 11 of 11.
- Independent API and made-up-input probes gave the results above. The reviewer's evidence logs are external, not kept.

**Limitations.** The first full-resolution combined probe stalled under software rendering and was stopped. The journeys were completed with focused probes instead, including a reduced device scale and timing probes with WebGL draw calls suppressed. The committed Year 4 browser journey ran normally. The desktop bridge was simulated. Windows WebView2, a real launcher closing and Unity were not exercised. The mixed Extend journey used real server previews and the committed predicates rather than the full rendered Stage 2 journey. No tracked files were edited.

NEEDS CHANGES

---

## Re-review 3: repair round 3 at `991c48c5`, APPROVED

**Reviewed HEAD** `991c48c56ce7b5174975f84bb4b1d6adeddc43f8`
**Range** `02451df6..991c48c5`
**Decision** APPROVED: zero blocking findings, one documentation note.

### Previous blockers

| Finding | Result | Independent evidence |
|---|---|---|
| G1, obsolete Quit | FIXED | Both original reproductions produced no quit messages and no prompts. Forcing clean replies through after cancellation also produced neither. |
| G2, silent second Begin | FIXED | The predicate rejects `discard → Cancel → walk`. The real Year 4 journey asked twice, kept the session on Cancel, and opened a fresh Year 0 woodland after confirmation. |

### Regression checks

Headless Chromium at 1280×720 with the desktop bridge stand-in.

| Check | Result |
|---|---|
| Back, Escape, Controls, Load, Replay Intro and Begin during a pending Quit | PASS. All six aborted the pending check and completed their normal action. |
| Close, reopen, start another Quit, deliver the obsolete reply first | PASS. Only the newer request posted a close. |
| Clean Quit from the main menu and from Settings | PASS. One close per click. |
| Unsaved Quit | PASS. Prompted, with Keep playing focused. |
| Transport failure and five-second timeout | PASS. Both prompted safely. |
| Two outstanding Quit clicks | PASS. First request aborted, its reply ignored, the second posted exactly once. |
| G2 negative and positive predicate cases | PASS |

The Controls lesson also rendered `Controls · Step 1 of 6` after its queued redraw.

### Finding

**NOTE: `BUILD-HANDOFF.md:334,356` and `drive-playtest-fixes.mjs:475–481`**
- **Reproduction:** hold back both Quit responses, click Quit twice, then release both.
- **Expected:** evidence for the claim that the first request was aborted.
- **Actual:** case 3 checks only the resulting close count. That proves there is no stacked close, but cannot tell apart aborting the first request and ignoring its completed reply. A separate Chromium probe saw the first request abort at about 88 ms and confirmed its forced late reply was ignored.
- **Recommendation:** narrow the handoff claim to what case 3 proves, or make that case observe the abort directly. No product repair is required.

### Commands and results

Run from `Tools/MultiRackSitkaP1Lab`, using a temporary folder outside the repository and a copy of the pinned DLL:

```bash
export CHROMIUM=/usr/bin/chromium-browser
export DOTNET=$(command -v dotnet)
export TMPDIR=/tmp/ccf-r4
export UI_DLL="$TMPDIR/art/bin/SitkaP1.Ui/release/sitkap1-ui.dll"

sha256sum "$TMPDIR/SitkaLab.Core.dll"

dotnet build src/Ui/SitkaP1.Ui.csproj -c Release \
  --artifacts-path "$TMPDIR/art" \
  -p:P0CorePath="$TMPDIR/SitkaLab.Core.dll" \
  --disable-build-servers

node tests/playtest-fixes-20261217/drive-playtest-fixes.mjs \
  "$TMPDIR/driver" repair round3 1280x720

node "$TMPDIR/probe.mjs" "$TMPDIR/custom" 1280x720
node "$TMPDIR/follow.mjs" "$TMPDIR/follow" 1280x720

git diff --check 02451df6..HEAD
git diff --name-only 02451df6..HEAD
git status --short --branch
```

- The pinned SHA-256 matched before and after testing.
- The Release build had 0 warnings and 0 errors.
- The repository browser driver passed **17 of 17**.
- Both independent probes passed after their input timing was adjusted for software rendering. A first attempt exceeded the five-second window and was not used as evidence.
- Six permitted files changed; diff checks passed and the worktree stayed clean.
- The reviewer's evidence files are external, not kept.

**Limitations.** Native Windows, WebView2, Unity and a real desktop window closing were not exercised. The reviewer relied on the coordinator's 25 of 25 unit run and exercised the relevant predicates independently. No repository edits, commits, pushes or merges were made. This verdict covers only the requested repair delta.

APPROVED

---

## Coordinator's own checks on the final commit

On `991c48c5`, independently of the builder:

| Check | Result |
|---|---|
| Changed files, `e563786a..991c48c5` | all in permitted paths |
| `src/Core` diff | empty |
| Privacy scan | 0 hits |
| `.p0ref` hash | intact |
| Protected `origin/main` (`bdeb6a32`) and `origin/integration/2d-sim` (`36947ee8`) | unchanged |
| B06–B09 build folders | unchanged |
| UI Release build | 0 warnings, 0 errors |
| `playtest-fixes.test.mjs` | 25 of 25 passed |

From earlier commits on this branch:

- **Launcher `test.sh`:** 211 passed on `b8e5b455`; the launcher was not changed after that.
- **Full browser driver at three sizes:** 150 of 150 passed on `45162c0c`.
