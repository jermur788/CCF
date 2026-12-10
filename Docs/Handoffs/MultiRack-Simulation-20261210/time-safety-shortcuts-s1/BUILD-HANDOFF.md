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
