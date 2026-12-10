# BUILD HANDOFF — Time-Advance Safety, Locked Left-Hand Shortcuts & Scenario 1 Tutorial Update

Task: `M2D-TIMESAFE-SHORTCUTS-S1` · decision `DEC-M2D-TIMESAFE-SHORTCUTS-20261210T152517Z` · attempt `ATT-M2D-TIMESAFE-BUILD-1`
Role: BUILDER (primary). Not merged, no PR opened. An independent reviewer re-runs everything.

## Identity

| Item | Value |
|---|---|
| Branch | `feat/multi-2d-time-safety-shortcuts-s1-v1` |
| Base SHA | `74e90a7b08ce3b9ace7552dbe4fcae6874e1191f` (= `origin/integration/2d-sim` at fetch time) |
| `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` (verified, untouched) |
| Implementation commit | `d4136ffbda4758154fb593256041162e79856cd7` |
| Branch HEAD | this handoff commit, on top of `d4136ffb` (exact SHA given in the builder's final report) |
| Worktree (WSL, absolute) | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-TimeSafety-Shortcuts-S1-20261210` |
| Linux node | `/home/jer/.local/node/bin/node` **v22.22.1** (see "Packet vs verified" below) |
| dotnet | `$HOME/.dotnet/dotnet` **8.0.134** (`global.json` pins 8.0.133, rollForward latestPatch) |

Start-of-work proof: `git rev-parse HEAD` = `74e90a7b08ce3b9ace7552dbe4fcae6874e1191f`, `git rev-parse origin/main` =
`bdeb6a324acaf4129c10fb0846faac8b64974360`, `git status --porcelain` empty (0 lines) right after `git worktree add`.

Why a new worktree: the assigned T3 checkout (`C:\Users\hp\.t3\worktrees\CCF-HP\t3-a0859428-…`, base `74e90a7b`) sits on the
Windows drive. Its `.git` file points at a `//wsl.localhost/…` path WSL git cannot open, and over `/mnt/c` WSL git reports
6,318 spurious mode changes (`core.filemode`) with a >2 minute `git status`. I created a WSL-native worktree from the shared
repository instead, following the existing `CCF-HP-Worktrees` convention, on the required branch at the required base.
The T3 checkout was left untouched.

## Changed files (exact)

Implementation commit `d4136ffb` (19 files, all inside the fence):

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js` — `?` card rows; pure `shortcutAction`, `PAN_KEY_BUTTONS`, `nextCandidateRings`,
  `recordMarkUndo` / `popMarkUndo` / `markUndoStep`; `state.skipPending`, `state.markUndo`; `hooks.focusMapAfterTimeStep`; `skip-confirm` in `COMMAND_IDS`.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` — `onKeyDown` dispatches through `SHORTCUT_HANDLERS`; `focusMapViewport`; C/H/Z/R/G/X helpers;
  key-repeat guard on time controls; Advance/Skip wiring; skip dialog wiring; old `PAN_KEYS` and the H-for-History branch removed.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js` — `sendCropMark` / `sendHabitatMark` (recorded for undo), `onAdd(event, { keepFocus })`,
  `removePending` returns its promise, `sendAdvance` focuses the map after a committed year.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js` — ticks and Fell adds recorded for undo; `addSequence` honours `keepFocus`.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/time-history.js` — Skip to Review confirmation; Skip N cycles moved from an alert (focused on its
  confirm button) to the same native dialog; focus to the map after completed skips.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js` — discard confirmation opens on Cancel.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/saves.js` — Load / Restore confirmations open on Cancel.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js` — `QUICK_MARK_TRAVEL_PX` 10 → 6.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` — `#skip-dialog`; `?` card note.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js`, `02-next-generation.js`, `03-timber-habitat.js`, `controls.js` — copy.
- `Tools/MultiRackSitkaP1Lab/tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` — **new**, 38 checks.
- `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/test-mg-units.mjs` — QM-U00/U02/U04 for 6 px.
- `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-camera-controls.mjs` — A03 for 6 px; B22 label.
- `Tools/MultiRackSitkaP1Lab/tests/tutorial-s1-50yr/stages.test.mjs`, `tests/tutorial-planting/chapter2.test.mjs`, `tests/encyclopedia/encyclopedia.test.mjs` — copy assertions.

Handoff commit: this file and `routing-ledger.jsonl` in `Docs/Handoffs/MultiRack-Simulation-20261210/time-safety-shortcuts-s1/`.

Not touched: `src/Core/**`, `src/Ui/wwwroot/**`, `build/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`,
`.p0ref/**`, `specs/`, `MultiRoutes.cs`, `SitkaP1.Ui.csproj`. No new module (a new `.js` needs route + csproj entries outside the fence).

## Final shortcut table (as built)

| Key | Action |
|---|---|
| `1`–`5` | Tick / untick rival 1–5 of the selected Crop Tree. Never a lens; with no Crop Tree they announce the Shift hint. |
| `Shift`+`1`–`5` | Lens: Woodland / Trees / Regeneration / Harvesting / Habitat (dispatched on `event.code` `Digit1`–`Digit5`; chapter lens limit honoured). |
| `C` | Crop Tree toggle on the selected tree (same gates as the right-click quick mark). |
| `H` | Habitat Tree toggle on the selected tree. History has no key (History button stays). |
| `Z` | Undo the newest mark of this session and year: Crop/Habitat change, rival tick, or trees added to the Fell Plan that are still pending. Never approved/executed work or time. |
| `R` | Open the Work Plan; again: back to the previous pane, focus to the map. |
| `W A S D` + arrows | Pan (unchanged); `N` pan north. `W` is never Work Plan. |
| `Q` / `E` | Previous / next rack (`[` / `]` kept). `E` no longer pans east. |
| `G` | Candidate rings off → Crop → Habitat → off (drives the existing Show Crop / Show Habitat switches). |
| `X` | Crown see-through (presses the stand view's own Reduce crown opacity button). |
| `Spacebar` | Queue ticked rivals to the Fell Plan; focus stays on the map. |
| `M`, `T` | Unchanged (single rack, overhead snap). |
| `Esc` | Existing ladder unchanged; native confirmation dialogs cancel on Esc. |
| Right-click | Anywhere on the map toggles Crop Tree on the **selected** tree (owner-locked; unchanged). Right press > 6 px = orbit only. |

Inert while typing (input/textarea/select/option/contenteditable), while any `<dialog>` is open (every confirmation is one),
with Ctrl/Meta/Alt, under the Starting Menu, Encyclopedia or survey inspection. A held (auto-repeated) Enter/Space on
Advance Year, the time menu items, the skips or a time confirm button is cancelled.

## Verification (commands run from `Tools/MultiRackSitkaP1Lab` in WSL; real results)

| # | Command | Result |
|---|---|---|
| 1 | `$HOME/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:P0CorePath=/home/jer/Development/CCF-HP/Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` | **Build succeeded, 0 Warning(s), 0 Error(s)** |
| 1a | same command **without** `-p:P0CorePath` | `error : P0 Core reference missing` (fresh worktree has no git-ignored `.p0ref`; see limitations) |
| 2 | `node build/2d-gate/module-graph.mjs` | **MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag** |
| 3 | `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | **38 passed, 0 failed** |
| 4a | `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh /tmp/ccf-timesafe-evidence` | **OVERALL: PASS (26 passed, 0 failed)** (U01–U26; U24 camera-controls 48 assertions) |
| 4b | `node tests/crop-turntable/turntable.test.mjs` | **47 checks PASS** |
| 4c | `node tests/intro-three-page/check-intro-contract.mjs` | **checks=142 failed=0** |
| 4d | `node tests/theme/theme.test.mjs` | **PASS 26 checks** |
| 4e | `node tests/candidate-cycling/candidate-cycling.test.mjs` | **73 passed, 0 failed** |
| 4f | `node tests/tutorial-s1-50yr/stages.test.mjs` | **PASS, 20 assertion groups** |
| 4g | `node tests/tutorial-planting/chapter2.test.mjs` | **52 assertions PASS** |
| 4h | `node tests/tutorial-ch3/chapter3.test.mjs` | **PASS, 19 assertion groups** |
| 4i | `node tests/encyclopedia/encyclopedia.test.mjs` | **checks=29 failed=0** |
| 4j | `node tests/playtest-ch1-ch2-fixes/fixes.test.mjs` | **PASS** |
| 4k | `node tests/custom-woodland-ui/compact-frame.test.mjs` | **all checks passed (1 skipped)** |
| 4l | `node tests/view25d-management-graphics/test-mg-units.mjs` | **4 of 119 failed — exactly the pre-existing base set** (below) |
| 4m | `node tests/woodland-picker/scenario2-picker.test.mjs` | **1 of 13 failed — pre-existing at base** (below) |
| 5 | `git diff --check` | clean |
| 5a | `sha256sum …/CCF-HP/Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` before and after the build | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` both times |
| 5b | `git status --porcelain` before commit | only the 19 intended files |

New test coverage (file 3): K01–K08 pure key map / rings / undo (including an exhaustive scan proving no key maps to
approve/execute/advance/skip); Q01–Q03 `?` card; T01–T04 Scenario 1 + controls copy and a stale-copy scan; C01–C04 static
audit of every `openDialog` initial focus, no focus onto destructive buttons, Esc/cancel wiring, time-button focus wiring;
H01 (**saved test**: 1–5 tick rivals, zero lens switches, with and without a Crop Tree); H02 Shift lenses; H03 C/H; H04
right-click acts on the selected tree only; H05 Z (tick, Crop, pending Fell, approved untouched, stale year); H06 R; H07 Q/E;
H08 W/arrows/N pan, E not pan; H09 G; H10 X; H11 Esc; H12 inertness of every key in 8 contexts; H13 key-repeat guard; F01
Space keeps focus and Tab still cycles; F02 focus after Advance, no double advance on Space/Enter; F03 `sendAdvance` focuses
the map; F04 `addSequence` keepFocus; M01 6 px threshold; S01 Skip to Review / Skip N cycles dialog opens on Cancel, Cancel and
Esc send nothing, confirm sends one skip, stale confirm sends nothing. main.js, commands.js, fell-draft.js and time-history.js
are loaded through `node:module` `registerHooks` (the pattern of `candidate-cycling.test.mjs` j7) with only API/DOM boundaries
stubbed; `renderAll`, `showArea`, `ensureCandidates` are replaced by probes inside the test loader only.

### Pre-existing failures (identical on a pristine `git archive 74e90a7b` export, run in `/tmp/ccf-base`)

- `test-mg-units.mjs`: GR-U01 (ground block / provenance hash), asset crowns above H (1.7 m), SP-U14 (main.js quick-mark
  static check), UC-U10 (T shortcut vs Work Plan overlay) — the packet's "4 of 119".
- `scenario2-picker.test.mjs` A5: expects `Refused (TestRefusal): …`, gets `Refused: …` — **not** in the packet's known list;
  fails identically at base.
- `test-asset-geometry` / `test-asset-log-orientation`: not run (not part of the requested suites).

Not run (packet forbids or not requested): `build/2d-gate/selftest.sh`, full `build/2d-gate.sh`, REV-B3/REV-B4 CDP drivers,
`Core.Tests`, `Phase1Save.Tests`, Unity, any browser/server. No server or browser was started; no port :33767 / :43649 /
:46593 was used.

## Packet vs verified code (not smoothed over)

1. **node version**: the packet says v26.13.1; `/home/jer/.local/node/bin/node --version` is **v22.22.1** (real Linux node, not `node.exe`).
2. **`.p0ref` location / build precondition**: the hash gate reads `Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll`
   (git-ignored). A fresh worktree has none; writing one is forbidden (`.p0ref/**`) and so is running `build-p0-core-ref.sh`.
   I built with `-p:P0CorePath=` pointing read-only at the main checkout's copy; the csproj's own SHA-256 gate passed.
3. **`quickMarkOutcome` does not exist.** The shared classifier is `createPressTracker()` (+ `tryQuickMark`), both gated on
   `QUICK_MARK_TRAVEL_PX`; consistency is by construction and asserted (M01, QM-U04).
4. **The 6 px threshold reverses a recorded decision.** `test-mg-units` QM-U02 replays real X11 right clicks that drift
   7.8–8.1 px; the earlier 10 px value existed because 5 px "silently did nothing" for real clicks. At 6 px those recorded
   clicks become orbit drags (no Crop toggle, no message). I implemented the packet's intent (6 px, upper end of "~5–6") and
   re-baselined QM-U02 to document it. **Owner/review attention suggested**; it is a one-constant change if 7–8 px is preferred.
5. **The multi-cycle skip confirmation opened on its confirm button** (an alert, `focusTarget = confirmBtn`). Fixed by the
   shared native skip dialog. **New Woodland discard, Load and Restore** also opened on the destructive button; fixed.
6. **Opening the time menu focuses its Advance Year item** (ARIA menu pattern; kept). A held Enter on the menu toggle could
   auto-repeat into it, so key repeats on time controls are now cancelled (H13).
7. `S1-50YR` tutorial already said "click History"; no "press H" copy existed outside the `?` card, which is fixed.

## Decisions taken within the packet (flag if unwanted)

- Focus after a time step also **arms Tab cycling** (as a map click does) so the marking rhythm continues; it ends on the
  first focus move off the map. Without WebGL2 the hidden map heading takes focus instead.
- Advance Year / menu Advance / Skip to Review move focus to the map **as they are pressed**, whatever the outcome.
- `Z` keeps up to 20 entries per session-year. Undoing a Fell add removes only orders still pending (checked before each send).
  The Habitat-Tree-Fell flow's add is undoable but does not restore the removed Habitat designation.
- `R` closing returns to the previously shown pane. `M`, `T`, `N`, `[`/`]` kept. `Esc` ladder unchanged (does not close the Work Plan).
- "Just show me the controls" copy changed (its header calls it owner-approved copy, ruling B-3; the packet asked for this update). Still six steps.

## Known limitations / unverified

- **Not browser-verified.** No Chromium/CDP run: native `<dialog>` Esc, real focus, real key repeat and the 2.5D canvas were
  verified only through the node harness and static checks. Real-input right-click feel at 6 px is unverified on hardware.
- Release build verified only with the `P0CorePath` override (above).
- Legacy CDP drivers that click Skip to Review and expect an immediate skip (e.g. `tests/phase1-time-history-ui/drive-step2.mjs`)
  will now meet the confirmation dialog; they were not run (waived/forbidden) and not updated.
- No Unity, Blender, Core or save-format changes.

## Repair after independent review

Attempt `ATT-M2D-TIMESAFE-REPAIR-1`, same builder, same worktree. Started at `5e6c5b217e966114aebdb00db017f804ee56bc60`
(verified with `git rev-parse HEAD`). Repair commit **`70f8bd1d62e9a312a734fc776d8422b8c5326c7c`**. The branch HEAD is the
handoff commit on top of it (its SHA is in the builder's final report). Not merged, no PR opened. `main` and `integration/2d-sim` were not touched.

`.p0ref/` was copied read-only from the shared checkout (`chmod -R a-w`), which the packet allows. SHA-256 of `SitkaLab.Core.dll` =
`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after. It is git-ignored and not committed.

### Finding → outcome

| # | Reviewer finding | Outcome |
|---|---|---|
| 1 (HIGH, G3) | 6 px right-drag threshold turns the recorded 7.8–8.1 px real clicks into drags | **Closed by owner decision (2026-12-10): keep 6 px.** No code change. `adapter.js` now has a comment at `QUICK_MARK_TRAVEL_PX`. It says 6 px is an owner decision made after independent review, that click drift and drag overlap so no pixel gate can separate them, and that the QM-U02 7.8–8.1 px fixtures are deliberately drags. QM-U02 assertions unchanged. |
| 2 (HIGH, G2) | Drivers that click `#skip-review` and expect an immediate skip now wait forever | **Fixed.** Every driver in `tests/` was audited (grep for `skip-review`, `skip-cycle*`, `skip-summary`, `skip-dialog/confirm/cancel`, `onSkip*`). `ui-smoke-multiarea.sh` S2: the refusal asserts that no dialog opens. One click is asserted to open the dialog on Cancel with `Skip 3 years`, sending no skip. **Cancel** and **Esc** (the dialog `cancel` event; the stand-in has no native Esc) each close it, send no skip and leave the year unchanged. Only `#skip-confirm` advances to Year 4, with exactly one skip request. `phase1-time-history-ui/drive-step2.mjs`: new `clickSkipAndConfirm()` asserts that the dialog opened on Cancel before confirming. It is used at all 4 real skips (Year 0→4, 5→8, MA-1-MIXED, live session 19). The Year-0 skip first checks that Esc and then Cancel leave the year at 0, in both the UI and the engine view. The two WorkPlanOpen refusals now assert that no dialog opens. `map-first-lenses-ui`: the refusal path already asserted no open `<dialog>`; an explicit `skipDialogOpen === false` is added. `tutorial-part1-ui`, `floating-tutorial-ux` and `s0c-parity` only check visibility, highlight or labels: no change needed. No driver drives Skip N cycles (only the static `stages.test.mjs` checks its HTML). No assertion was deleted or relaxed. |
| 3 (MEDIUM) | `Z` cannot undo "Remove Fell Mark & Set as Crop Tree" | **Fixed.** `removeFellThenCrop` saves the pending order's own `reason` and records **one** `crop-over-fell` entry through `recordMarkUndo` with `cropped` true or false. Undo runs in **reverse order: un-crop first, then put the pending Fell order back** with the same reason (new `commands.js restorePendingFell`, not recorded again). If the un-crop does not happen, the Fell half is not sent. The whole entry is skipped once the plan is approved, so it never adds to approved work and never half-undoes. The session/year stamp still puts it out of reach after Advance Year or a skip. If the engine refused the Crop half, Z still gives back the removed Fell order. If the order's reason was not in the view, no reason is invented and only the Crop half is recorded, as a plain crop mark. Covered by K07 (pure step) and new **H05b** (6 cases). Mutation check: removing `recordUndo(cropped)` or the un-crop guard makes H05b fail. |
| 4 (LOW) | Controls lesson omits `X`; "Time never moves from a key press" is false | **Fixed.** `select-rack` (the view-controls step) now teaches X crown see-through. `advance-history` now reads: time moves only from the Advance Year and Skip to Review buttons, and neither has a keyboard shortcut; if you deliberately Tab to one of those buttons, Enter or Space presses it, and focus then returns to the map. The `?` card had no matching row. It gains an `Advance Year` row with the same rule, and the `store.js` comment now says "no shortcut key". Six steps and their ids are unchanged (asserted in T03). |

### Repair verification (run from `Tools/MultiRackSitkaP1Lab` in WSL, Linux node v22.22.1)

| # | Command | Result |
|---|---|---|
| 1 | `$HOME/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` (no override; `.p0ref` present) | **0 Warning(s), 0 Error(s)** |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS: 41 modules**, acyclic, 1 module script tag |
| 3 | `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | **39 passed, 0 failed** (was 38; +H05b, K07/Q01/T03 extended) |
| 4a | `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh /tmp/ccf-timesafe-repair-ev` | **OVERALL: PASS (26 passed, 0 failed)** |
| 4b–k | turntable / intro contract / theme / candidate-cycling / S1 stages / Chapter 2 / Chapter 3 / encyclopedia / playtest fixes / compact-frame | 47 PASS / checks=142 failed=0 / 26 PASS / 73 passed 0 failed / 20 groups PASS / 52 PASS / 19 groups PASS / checks=29 failed=0 / PASS / 251 passed 0 failed 1 skipped |
| 5 | `node tests/view25d-management-graphics/test-mg-units.mjs` | **4 of 119 failed**: GR-U01, asset crowns, SP-U14, UC-U10. These are the same pre-existing set. |
| 6 | `TMPDIR=/tmp NODE=… bash tests/ui-smoke-multiarea.sh /tmp/ccf-timesafe-smoke` (Debug build, OS-assigned port 33353, server stopped by the script) | **307 passed, 2 failed: M09 + J99, both pre-existing.** J99: the page witness dies while loading `three.core.min.js` (`ReferenceError: AbortController is not defined` in the node vm context), before any J or S2 check. **The new S2 skip assertions therefore did not execute.** The extracted embedded witness passes `node --check`, and so does the base one. |
| 7 | `node --check` on `drive-step2.mjs` and `drive-map-first-lenses.mjs`; `bash -n tests/ui-smoke-multiarea.sh` | OK |
| 8 | `git diff --check`; file fence; `git status` | clean; only `src/Ui/multi/**` and `tests/**` (plus this handoff folder); only the intended files |

**Not run, and not claimed:** the CDP or Edge drivers (`drive-step2`, `drive-map-first-lenses`). They need a browser, and their edits
are source-level only. The S2 smoke assertions are blocked by the pre-existing J99. Nothing was checked in a real browser: native `<dialog>` Esc, the
composite undo against the live engine, and real focus. No Unity, Core, save-format or `.p0ref` change. Ports :33767, :43649 and :46593
were not used. A `sitkap1-ui` process (pid 902563, port 43031) belongs to the shared parent checkout, started before this
repair, and was left alone.

**Where I partly disagree with the reviewer:** Finding 2 calls `ui-smoke-multiarea.sh` the active witness that "breaks". At this
base its page witness already stops at J99 before the skip section, so the new dialog changed nothing in the smoke's observed result
(still 307/2). The finding is still correct in substance: the step would have hung as soon as J99 is repaired, and `drive-step2` would hang now.
I fixed both.

## Repair 2 (final bounded repair)

Same builder, same worktree. Started at `c0209033ba3ebbe98e800126314e8df682a874b4`, checked with `git rev-parse HEAD`. Closes
exactly two findings. Not merged, no PR. `routing-ledger.jsonl` not edited.

### Files changed

- `src/Ui/multi/main.js`: `removeFellThenCrop` captures the disposition and executor; `applyUndoStep` passes them to `restorePendingFell`.
  Two names added to the existing `work-plan.js` import.
- `src/Ui/multi/commands.js`: `restorePendingFell(areaId, treeId, reason, keep)`.
- `src/Ui/multi/panels/work-plan.js`: the existing `stemDispositionInfo` and `executorForOrder` are now exported. Their bodies are unchanged.
- `src/Ui/multi/store.js`: the `crop-over-fell` entry comment; the `Advance Year` row of `SHORTCUTS`.
- `src/Ui/multi/tutorial/lessons/controls.js`: the `advance-history` step's `how`.
- `tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs`: H05b extended, new H05c, Q01 and T03 copy assertions updated.
- This handoff folder: this section, `repair2-disposition-roundtrip.mjs` (the real-engine harness) and `repair2-disposition-roundtrip.log` (its output).

### 1 (BLOCKING): Z undo now keeps the felling disposition and executor

**Capture.** Before `removeFellThenCrop` sends `pending/remove`, it reads the order's disposition with `stemDispositionInfo(areaId, treeId)`. It
reads the executor with `executorForOrder('Fell', areaId, treeId)`. These are the same functions that render the Work Plan's
`[data-disposition-value]` / `[data-executor-value]` buttons. They read `state.economy` (`activeQuote.harvestJob.stemDispositions`, then
`pendingFellDispositions`, then `pendingOrderExecutors`). No field is invented. The engine defaults (`SellAndExtract`, `Contractor`) and a
Money-off session (`state.economy === null`) are stored as `null`, which means there is nothing to restore. The `crop-over-fell` entry
gains `disposition`, `dispositionLabel` and `executor`.

**Restore.** `restorePendingFell` keeps the same guards and the same `fence` source (`currentFence()`). It sends `pending/add` with the
player's reason. Only once that has committed does it send `api/multi/economy/disposition`, and only if a non-default disposition was
captured. It sends `api/multi/economy/executor` with `kind: 'Fell', targetKey: treeId` only if a non-default executor was captured.
After a refused `pending/add` nothing else is sent and nothing is announced, because `run()` has already shown the refusal. If the page is
locked after an unconfirmed outcome, no further restore is sent.

**Refusals are not swallowed.** Full success announces `Undone: … with its felling disposition (Keep for Own Use). Nothing has been
cut.` If a restore call is refused or unconfirmed, the announcement is `Partly undone: … is back in the Fell Plan as a pending order, but the
page could not put back its felling disposition (…)`, followed by `Check it in the Work Plan.` `run()` also shows the engine's
own refusal. The undo is never reported as complete.

**Existing guards unchanged:** an approved plan skips the whole entry; a refused un-crop does not send the Fell half; the entry goes
stale after Advance Year or a skip; only pending work is touched. `markUndoStep` is unchanged.

**Executor: a fact the packet did not state.** The engine refuses every non-Contractor Fell executor (`EconomyFellContractorOnly`,
`MultiAreaContinuation.Commands.Economy.cs`). The Work Plan shows Fell as a static "Contractor only" pill with no
`[data-executor-value]` control. A Fell order's executor can therefore only ever be the default, so the executor restore never sends
anything in real play. It is implemented and tested as the packet asked, guarded so that a value is restored only when it was set and is
not the default. The real-engine run confirms the 409.

### 2 (LOW): time-advance copy

The `advance-history` step and the `?` card's `Advance Year` row now name **Advance Year, Skip to Review, Skip 2 cycles and Skip 3 cycles**.
They say none of them has a keyboard shortcut and that the Skip buttons ask first. The note about deliberately tabbing to one and pressing
Enter or Space (focus returns to the map) is kept. The lesson still has six steps with the same ids.

### Tests and mutation checks

- **H05c** (new) loads the real `commands.js` with only `./api.js` stubbed by a tiny engine that uses the real defaults. It checks four
  things. First, KeepForUse and LeaveAsDeadwood come back intact, order first and then the disposition, with an exact body. Second, a set
  executor is restored with the Work Plan's order key. Third, no disposition or executor call is sent for `undefined`, all-null or
  explicit-default captures. Fourth, the failure paths: a refused re-add sends nothing more and claims nothing; a refused disposition, a
  refused executor or a lock is announced as `Partly undone`, naming exactly what was not put back.
- **H05b** (extended) covers the capture side. KeepForUse and LeaveAsDeadwood, plus a Landowner executor entry, are captured before the
  remove and handed to `restorePendingFell` by Z. Defaults are captured as null. The existing cases now assert the explicit all-null `keep`.
- **Mutations, each run and then reverted.** The files were restored byte-identical, checked by SHA-256.
  - M1: disposition restore disabled → H05c FAIL.
  - M2: executor restore disabled → H05c FAIL.
  - M3: capture forced to null → H05b FAIL.
  - M4: Z no longer passes `keep` → H05b FAIL.

### Real-engine round trip (not contract-level only)

`repair2-disposition-roundtrip.mjs` starts the **built Debug** `sitkap1-ui.dll` on an OS-assigned 127.0.0.1 port (39119; the earlier
attempt used 40117) against a scratch fixture copy, with `--multi-experiment=ma-1`. It turns Money on and drives tree MA-A-001 in rack
MA-A through: `pending/add` → disposition `KeepForUse` → `pending/remove` → undo with the **real repaired `restorePendingFell`** from
`commands.js`. Only `api.js` is replaced, by real HTTP. Then it reads the result back from `api/multi/economy/view`. Result: **PASS, 0
failed**.

- **Baseline, the old undo (re-add only):** `SellAndExtract`. This reproduces the defect.
- **Repaired undo:** `KeepForUse / Keep for Own Use`. The order is pending again with the player's reason. Requests sent:
  `pending/add 200`, `economy/disposition 200`.
- **LeaveAsDeadwood:** the same round trip reads back `LeaveAsDeadwood / Leave as Deadwood`.
- **Fell → Landowner executor:** `409 EconomyFellContractorOnly`.
- **Real refusal path:** Money is switched off between the remove and the undo. The page itself could not reach this, because the
  switch resets the session and makes the entry stale, so it only serves to obtain a genuine engine refusal. Requests:
  `pending/add 200`, `economy/disposition 409 EconomyModelRequired`. The player is told `Partly undone: … could not put back its
  felling disposition (Keep for Own Use)`.
- The process was stopped with SIGINT (exit 0) and the scratch directory was removed. Afterwards the only listener is the pre-existing
  :43031.

This is not a browser run. Picking the tree on the map, pressing `Z` on a real keyboard and the visible Work Plan buttons were not
exercised. They are covered by the node harness (H05b) only.

### Repair 2 verification (WSL, `Tools/MultiRackSitkaP1Lab`, Linux node v22.22.1, dotnet 8.0.134)

| # | Command | Result |
|---|---|---|
| 1 | `$HOME/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **0 Warning(s), 0 Error(s)** (Debug was also built for the round trip: 0/0) |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS: 41 modules**, acyclic, 1 module script tag |
| 3 | `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | **40 passed, 0 failed** (was 39; +H05c, H05b/Q01/T03 extended) |
| 4a | `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh /tmp/ccf-repair2-slice-ev` | **OVERALL: PASS (26 passed, 0 failed)** |
| 4b | `node tests/candidate-cycling/candidate-cycling.test.mjs` | **73 passed, 0 failed** |
| 4c | `node tests/tutorial-s1-50yr/stages.test.mjs` | **PASS, 20 assertion groups** |
| 4d | `node tests/tutorial-planting/chapter2.test.mjs` | **52 assertions PASS** |
| 4e | `node tests/encyclopedia/encyclopedia.test.mjs` | **checks=29 failed=0** |
| 4f | `node tests/intro-three-page/check-intro-contract.mjs` | **checks=142 failed=0** |
| 4g | `node tests/theme/theme.test.mjs` | **PASS 26 checks** |
| 5 | `git diff --check`; fence; `.p0ref` SHA-256; `git status`; listeners | clean; only `src/Ui/multi/**`, `tests/**` and this folder; `9a99f781…34b3` before and after; only the intended files; nothing of mine listening |

**Not run (waived):** legacy CDP drivers, `selftest.sh`, full `2d-gate.sh`, `Core.Tests`, `Phase1Save.Tests`, Unity, any real browser.
Ports :33767, :43649, :46593 were not used, and :43031 was left alone.
