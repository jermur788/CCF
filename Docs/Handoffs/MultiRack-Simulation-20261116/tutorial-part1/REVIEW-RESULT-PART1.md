# REVIEW RESULT: Playable Milestone 10, Part 1 (guided tutorial, map distance aids, plain-English live screen)

**Verdict: NEEDS CHANGES.** There are 4 MAJOR findings and 0 BLOCKING findings. The code that was tested is sound. The gaps are untested surfaces.

## 1. Independence statement

The implementer was GPT-6.2 Sol. The specification author was Claude Opus 5.5. I am Claude Sonnet 5.5, in a fresh read-only session. I am independent of both in model and in session. I wrote none of the code and none of the spec. I treated the worker's handoff and Edge evidence as claims. Every number below comes from commands I ran myself on this candidate, unless a row says otherwise.

| Item | Value |
|---|---|
| Candidate SHA (verified with `git log -1 --format=%H`) | `3c7eb63ace737f88db7eda9d4893ddc77e4e4b94` |
| Base | `523e2e59cc329f661c723946ac05b4e056c3d5f5` |
| Diff | 40 files, +4558 / -237 (`git diff --stat 523e2e59..HEAD`) |
| Review branch | `review/multi-2d-tutorial-part1-v1` |
| Toolchain | `~/.dotnet/dotnet` 8.0.134; Windows Node v26.13.1; Windows Edge `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` |
| Pinned Core reference | `SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (matches) |
| Edge evidence (mine, outside the repo) | `C:\Users\hp\AppData\Local\Temp\ccf-tutorial-part1-review-210411\` (`run.log` and 14 PNGs) |
| My probe scripts and output (outside the repo) | `C:\Users\hp\AppData\Local\Temp\ccf-tutorial-part1-review-probe\` |

### Departures from the lane setup (stated, not hidden)

- **The host worktree could not be used for git.**
  - The assigned Windows-mount worktree is a git worktree whose gitdir points at `//wsl.localhost/Ubuntu/home/jer/Development/CCF-HP/.git/worktrees/...`.
  - Windows git refused it with "detected dubious ownership". Git inside WSL reported "not a git repository".
  - I did not change any global git configuration.
- **I did everything in a WSL-native shared clone.**
  - Command: `git clone --shared /home/jer/Development/CCF-HP/.git /home/jer/Development/CCF-TutorialP1-Review-20261130-205347`.
  - I then ran `git checkout -b review/multi-2d-tutorial-part1-v1 3c7eb63ace737f88db7eda9d4893ddc77e4e4b94`.
  - `git log -1 --format=%H` printed `3c7eb63ace737f88db7eda9d4893ddc77e4e4b94`. `git status --porcelain` was empty.
  - I did not touch `/home/jer/Development/CCF-HP/.git/config`. The stale `config.lock` is still there.
  - The clone's own `origin` URL was set to GitHub. That edit is inside the clone only.
- **The "two Core failures on the Windows mount" case did not arise.** Core ran once, in a WSL-native clone, so there is only one Core run to report.
- **I made a temporary base worktree inside my clone.** It is at `/home/jer/Development/CCF-TutorialP1-Review-BASE-20261130`, checked out at `523e2e59`. I used it only to get a baseline for an existing smoke test (finding F4).

## 2. Commands run and exact outputs

| # | Command | Result (quoted) |
|---|---|---|
| 1 | `~/.dotnet/dotnet build Tools/MultiRackSitkaP1Lab/MultiRackSitkaP1Lab.sln -c Release --no-incremental --nologo` | `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` / `Time Elapsed 00:00:15.04` / `exit=0` |
| 2 | `... tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release --no-incremental --nologo` | `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` / `exit=0` |
| 3 | `... src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental --nologo` | `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` / `exit=0` |
| 4 | `dotnet run --project .../Core.Tests/SitkaP1.Core.Tests.csproj -c Release --no-build` | `360/360 passed, 0 failed`; `FAIL` lines: 0; exit 0. The 5 new `TUT-P1 summary:` tests all print PASS. |
| 5 | `dotnet run --project .../Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release --no-build` | `99/99 passed, 0 failed` / `scratch removed: True` / exit 0 |
| 6 | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[store.js, dom.js, ... tutorial/runner.js, main.js]` / exit 0 |
| 7 | `git diff --check 523e2e59..HEAD` | no output, `exit=0` |
| 8 | `bash tests/tutorial-part1-ui/run-tutorial-part1-edge.sh <evidence-dir>` (all four groups, both viewports) | See the table below. `OVERALL: PASS (400 passed, 0 failed)`. |

Additional checks I ran myself:

| Check | Result |
|---|---|
| `git diff --name-only 523e2e59..HEAD` against protected paths (`Assets/ Packages/ ProjectSettings/ src/Core/Phase1/ src/Ui/wwwroot/ Docs/Project/ fixtures/ Tools/MultiRackSitkaLab/ build/2d-gate/`) | `none` |
| `git rev-parse HEAD:.../src/Ui/wwwroot` | `dabdbd7fa07cd01148af14464c45ceea02548378`, equal to the base tree and to `frozen-anchors.json` `wwwrootTreeId` |
| `node --check` on all 24 added or modified `.js`/`.mjs` files | `checked=24 failed=0` |
| `bash -n` on the 2 changed shell scripts | both ok |
| BOM or CRLF in the tutorial modules | none |
| New `package.json`, `node_modules`, bundler or `.ts` files | none |
| Frozen anchors | Source-pin anchors 1–6 and the three pins for 8 match the manifest regexes. Anchors 7 and 9 from my Core stdout: `776a68df…ce22d` (both sides) and `93e9abda…9251f`, equal to the manifest. The P0 DLL SHA-256 matches. |
| Existing `tests/ui-smoke-multiarea.sh` on the candidate (Debug UI build) | `313 passed, 19 failed`, `OVERALL: FAIL`. See F4. |
| The same script on the base commit | `377 passed, 0 failed`, `OVERALL: PASS` |
| Lesson copy against spec Appendix A (my script) | All 13 chapter steps and 6 controls steps: `prompt`, `note`, `how`, `why` and `kind` are identical. Title, blurb and intro (with the em dash and en dash) are identical. Zero DIFF lines. |

### Edge suite (mine), per group and viewport

| Group | 1920×1080 pass/fail | 1280×720 pass/fail |
|---|---:|---:|
| 1 Opening, controls, starter | 25 / 0 | 25 / 0 |
| 2 Ruler, ring, numbers | 17 / 0 | 17 / 0 |
| 3 Chapter 1 loop, layout, persistence | 96 / 0 | 96 / 0 |
| 4 Wording | 54 / 0 | 54 / 0 |
| Browser assertions | 192 / 0 | 192 / 0 |
| Server shutdown and stderr checks | 8 / 0 | 8 / 0 |

`VIEWPORT 1920x1080: 192 passed, 0 failed`, `VIEWPORT 1280x720: 192 passed, 0 failed`. The runner printed `OVERALL: PASS (400 passed, 0 failed)`. These match the worker's claimed numbers. The suite is green, but it never visits the two surfaces that carry findings F1 and F2 (see F6).

## 3. Carried findings from the interrupted review

### (a) Rack naming in larger woodlands: CONFIRMED. Severity MAJOR (F1)

- **File and line:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js:558`:
  ```js
  byId('map-subtitle').textContent = activeArea.label + ' · ' + (visAreas.length > 1 ? visAreas.length + ' racks visible' : '1 rack') +
  ```
- **Why it shows "Lane A".**
  - `activeArea` is `currentArea()`, which is `areaView(state.areaId)`. That is an entry of `state.view.areas`, whose `label` is the engine label "Lane A".
  - The in-page `label ← displayLabel` remap in `api.js:145` and `:222` is applied only to `state.standOverview`, not to `state.view`.
  - The 2-rack path at `renderer-svg.js:350` was fixed to `areaName(area.areaId)`. The 3+ rack path was missed.
- **Rendered path.** New woodland → preset `fm-064-sitka-edge-broadleaves-v1` (5 racks) → map header. My probe at 1920×1080 read `#map-subtitle` = `Lane A · 2 racks visible · 0.1280 ha`. It appears on every pane (Tree, Navigator, Work Plan, Trees, Results, Details, Learn). The screenshot `vp1280-group2-group2-multilane-1280x720.png` shows it beside "Stand map".
- **Related "lane" text on the same 5-rack woodland (my probe and screenshot):**

  | Surface | Text | Source |
  |---|---|---|
  | `<span class="minimap-title">` | `Woodland (5 lanes)` | `map/minimap.js:140` |
  | mini-map `svg@aria-label` | `Whole woodland mini-map (5 lanes; showing 2); click or press Enter on a lane to switch` | `map/minimap.js:42` |
  | `#announce` and a visible banner in the map toolbar | `Started new woodland: Forest maker — 0.64 ha, 5 lanes, Sitka + edge broadleaves (synthetic, not a surveyed Irish forecast).` | `dialogs/woodland.js:324` prints the server `experimentBadge`, which comes from `ForestMakerRecipe.cs:327,333` |
  | Load receipt | `all N lanes` | `dialogs/saves.js:203` |

  The handoff admits the first and last as "residual generic wording". It does not mention the `#announce` and banner text.
- **Spec position.**
  - R19 names the map subtitle explicitly: "Forest Maker areas display as 'Rack N' everywhere the UI names an area (map subtitle, area switch…)".
  - R19 also says "No new live string says 'lane'" and that existing "lane" wording is "replaced or listed as residual with its reason".
  - The map subtitle and the `#announce` banner are neither replaced nor listed.
  - The group-4 acceptance only scans the 2-rack starter, so it cannot see this.
- **Severity: MAJOR.** A named requirement is violated on a default-visible surface for every Forest Maker woodland of three or more racks. The handoff overstates the cleanup ("Rack N via `displayLabel`… map and SVG descriptions"). The headline tutorial woodland (2 racks) is not affected.
- **Smallest fix.**
  - `renderer-svg.js:558`: use `areaName(activeArea.areaId)`.
  - `minimap.js:42,140` and `saves.js:203`: replace "lane(s)" with "rack(s)".
  - `woodland.js:324`: build the announce from the recipe the way `main.js` builds its badge (lines ~62–72), not from the server badge string. Do not edit the C# text. It feeds the manifest.
  - Optional: `minimap.js:100` still draws the letters A–E in the pills where everything else says "Rack 1…5". I read that from code and from the screenshot.

### (b) `NOT RECORDED` in the Money Off confirmation: CONFIRMED. Severity MAJOR (F2)

- **File and line:** `src/Ui/multi/commands.js:282`. The line is unchanged from the base (`git show 523e2e59:…/commands.js` has the same text at line 282):
  ```js
  : 'Turning Money Off opens a fresh Year-0 session of this stand with Economy disabled (financial history reads NOT RECORDED and Save v2 slots are available).';
  ```
- **Rendered path.** Header `#economy-toggle` (Money: On) → `#economy-toggle-dialog` → `#economy-toggle-text`. I read the text at runtime. The same scan flagged it as a raw provenance token outside the glossary:
  `["#economy-toggle-text","Turning Money Off opens a fresh Year-0 session of this stand with Economy disabled (financial history reads NOT RECORDED and Save v2 slots are available)."]`.
- **Spec position.** §5.6 and R23 ban raw provenance tier tokens as player-facing text. The glossary is exempt under DR-05, and this is not the glossary. The dialog is a dialog, which §5.6 lists as a live surface.
- **Why the worker missed it.** The group-4 scan never opens this dialog. The handoff's "Guardrail 7 audit" and the "exhaustive" wording do not account for it.
- **Severity: MAJOR.** It is a violation of a stated "must not" on an on-demand surface. The blast radius is one clause in one confirmation. I rated it MAJOR, not MINOR, for consistency: it breaks a MUST that R23 required an exhaustive audit to catch, and it falsifies the handoff's audit claim.
- **Smallest fix.** `commands.js:282`: for example "…with Economy disabled (financial history will show as 'Not recorded', and Save v2 slots are available)". Then add this dialog to the group-4 scan.

## 4. Other findings

Severity scale used here:

- **BLOCKING:** unsafe to integrate, or breaks a frozen guarantee.
- **MAJOR:** violates a stated requirement or silently drops a mandated behaviour or test.
- **MINOR:** a real deviation with negligible player impact.
- **NOTE:** an observation with no required change.

### F3. MAJOR. The default `#disclosure` line was replaced by a generic sentence. No requirement asked for that.

- **Where:** `src/Ui/multi/main.js:195`. Base: `main.js:185-189`.
- **Base behaviour.** The disclosure showed the experiment's own statement (`view.experiment.disclosure` or `MultiDisclosureStage4`), for example "SYNTHETIC AUTHORED TWO-AREA SITKA EXPERIMENT. NOT A SURVEYED IRISH FOREST. AREAS NOT ASSESSED COMPARABLE. SITE UNKNOWN. CONNECTED WOODLAND… NO TREATMENT TRANSFER…".
- **Candidate behaviour.** It shows `READINGS_UNAVAILABLE` when the readout is unavailable. In every other case it shows this fixed sentence:
  `'These trees are simulated. Results depend on the woodland and its settings.'`
  My probe read it on default `/multi`.
- **What survives and what does not.**
  - The header chips still say `Synthetic — not surveyed · Areas not comparable · Site UNKNOWN · Connected woodland · No treatment transfer`.
  - The full-sentence disclosure, including "NOT A SURVEYED IRISH FOREST", "SITE UNKNOWN" and "CONNECTED WOODLAND" in `#disclosure`, is gone.
- **Spec position.**
  - Nothing in §5.6 or Appendix B calls for it.
  - The forbidden list targets the "Model read-out unavailable" branch at `main.js:214`.
  - D-030 is the state-honesty decision.
  - The handoff's audit table does not list this replacement.
- **Consequence.** Existing assertions that were not updated now fail (see F4: J03, F2g). The base text was a deliberate project statement. Removing it was an unreported behaviour change.
- **Smallest fix.** Restore the base branches at `main.js:185-187`. Swap only the "unavailable" branch for `READINGS_UNAVAILABLE`. Re-run the group-4 wording scan to confirm the restored text has no forbidden strings. If the owner wants shorter copy, that is an owner decision with updated tests.

### F4. MAJOR. The existing `tests/ui-smoke-multiarea.sh` regressed from 377/0 to 313/19. R23 requires text assertions to be updated.

- **Evidence.** The same script, run with the same Debug build procedure.
  - Candidate: `313 passed, 19 failed`, `OVERALL: FAIL`.
  - Base `523e2e59`: `377 passed, 0 failed`, `OVERALL: PASS`.
- **The 19 failures:** J03, J04, J05, F2b, F2c, F2g, R2a, R2b, R2c, R2d, R2e, R2f, R2h, R2l, R2m, R2n, R3a, R3b, J99.
- **Deterministic causes I can attribute (assertions on text the candidate replaced, not updated):**
  - **J03.** `ui-smoke-multiarea.sh:1595-1600` still requires `#disclosure` to contain 'NOT A SURVEYED IRISH FOREST', 'AREAS NOT ASSESSED COMPARABLE', 'SITE UNKNOWN', 'CONNECTED WOODLAND', 'NO TREATMENT TRANSFER'. See F3.
  - **F2b and F2c.** `:1647` and the nearby check still require the text to contain `unavailable`. The candidate text is now `Some readings did not arrive — choose Re-read.`
  - **F2g.** `:1665` requires `#disclosure` to contain 'CONNECTED WOODLAND' after a paired re-read.
- **Not isolated.** J04 onward (the competitor, inspector and Inspect Cell checks). J04 times out waiting for `#rank-layer [data-rank-toggle]`. Later, J99 reports `TypeError: Cannot read properties of null (reading 'dispatchEvent')` at `page-witness.mjs:632`, so 45 later checks never ran (377 − 332).
  - I did not isolate the root cause.
  - My best reading is that the DOM stand-in in that script does not support something the new `tutorialAfterRender` or inspector markup calls. The real-browser group 3 passes 96/96 for the same ranks, so this may be a stand-in incompatibility, not a product bug. I did not prove it.
- **Spec position.** R23: "Existing tests that assert exact replaced live text are updated to the new text". §5.7 and U-08 allow `ui-smoke-multiarea.sh` to be outside the verification diet. They do not allow shipping assertions the candidate itself made false.
- **Handoff accuracy.** The handoff does list "the runtime of `tests/ui-smoke-multiarea.sh`" under *Not run*, so it is not a hidden claim. It still edits that script's assertions and describes the edits as complete: "Existing test edits are limited to live strings".
- **Smallest fix.** Fix F3. Update the F2b/F2c assertions to the new wording. Re-run the script until it is 377/0, or document the stand-in incompatibility and fix the stand-in.

### F5. MINOR. The multi-lane ruler drops all north labels. The assertion passes on the west labels alone.

- **Where:** `map/renderer-svg.js`, `drawRuler(... avoid)`, called with `pillBoxes` at line 553 for the multi-lane renderer.
- **Evidence (my probe, 5-rack preset at Fit).**
  - North ticks exist at x = 0, 5, 10, 15, 20, 25, 30.
  - The `#ruler text` list contains only `z` labels: `["z","0 m"] … ["z","80 m"]`.
  - There is no `x` label. All four 10 m north labels were suppressed by the rack-pill collision test.
  - The screenshot agrees: the pills show, but there are no "0 m / 10 m / 20 m / 30 m" labels along the north edge.
- **Spec.** §5.3: ticks at multiples of 10 m "are major and labelled". R15 accept: "a 5-rack preset shows the ruler in the multi-lane renderer".
- **Why this is MINOR.** The ruler is present and the acceptance sentence is met. The single-area renderer, which the starter uses, labels both axes correctly (Rack 1 reads 0/10/20 m and Rack 2 reads 20/30/40 m; group 2 passes).
- **Weak test.** The group-2 check (`drive-tutorial-part1.mjs:576`) is `multi.ticks > 0 && multi.labels.length > 0`. The west labels alone satisfy it.
- **Smallest fix.** Place the north labels above the pills, or label every other pill-free tick. Tighten the assertion to require an x label.

### F6. MINOR. The group-4 wording scan cannot see the surfaces where F1, F2 and F3 live.

- **Where:** `tests/tutorial-part1-ui/drive-tutorial-part1.mjs:985-1115`.
- **Coverage gaps.**
  - It visits only the default 2-area woodland and the 2-rack starter. It never visits a 3+ rack woodland.
  - The "lane" rule is `/\bLane [AB]\b/`, applied to the starter only. It would not flag "Lane A" in a 5-rack woodland, "lanes", or the `#announce` banner.
  - It never opens the Money toggle dialog or the Saved-games load receipt.
  - The scan skips `[data-history-section="not-recorded"] details` and any `dialog:not([open])`. Those exemptions are reasonable, but they have to be paired with scans of every dialog.
- **Consequence.** A green group 4 (54/54 at each viewport) does not support the handoff's "audit covered the UI sources…" claim.
- **Smallest fix.** Add a 5-rack scan, the Money dialog and a `/\blanes?\b/i` rule with an explicit allow-list.

### F7. NOTE. The Escape comment block in `main.js` (~lines 690–700) still lists eight layers. The tutorial spotlight is layer 3 in code (`main.js:714-717`). The behaviour is correct.

### F8. NOTE. `checks.js` `quoteShown` returns `true` when `economyEnabled === false`, even with no other engine data. It is always wrapped by `woodlandIsStarter` in the shipped lessons, so no step can pass on missing data. R04 asks for fail-closed on missing engine data. This is a design choice, not a defect, but I would prefer `false`.

### F9. NOTE. The persisted shape adds `activeLessonId`, which the R06 text does not list. It is validated (`persistence.js:40`), additive and one-way, and corrupt values fall back to an empty state.

### F10. NOTE. The handoff states an exact Core count of 355 for the base. I did not re-run the base Core suite. I observed 360 = the 5 new `TUT-P1 summary` tests on top of that stated count.

## 5. TUT-P1-R01..R28

PASS = my own evidence meets the spec's Accept clause. FAIL = it does not. NOT TESTED = I did not exercise it.

| Req | Result | Evidence |
|---|---|---|
| R01 Module set | PASS | Nine files at the §5.1.1 paths. `module-graph` PASS (26 modules, 9 are tutorial). Group 4 fetched all nine with 200. |
| R02 Zero-build registration | PASS | `MODULE-GRAPH PASS`, `node --check` 24/24, no BOM or CRLF, 9 route tuples and 9 `EmbeddedResource` entries following F7 (`MultiRoutes.cs`, `SitkaP1.Ui.csproj` diffs), no `package.json`/bundler, group 4 "all nine files serve 200 text/javascript". |
| R03 Data-driven lessons | PASS | Five lessons: frozen, `schemaVersion=1`, `availability` `available`/`outline` as required. The three outline stubs have `steps=0`. `runner.js` has no lesson ids or prose (grep empty). The menu shows 2 startable and 3 "Planned — not available yet" (my probe). |
| R04 Read-only checks, fail closed | PASS | Read `checks.js` in full: no `fetch`, no `call(`, no DOM. `evaluateCheck` returns `false` for unknown id, non-object spec, empty `all`, and on exception. Group 1 "R04 unknown id, malformed spec and missing data all fail closed" passes at both viewports. Note F8. |
| R05 Zero browser math | PASS | No arithmetic in any tutorial module (my grep). Added lines elsewhere: ruler and ring geometry only (§5.1.4 allows it), plus display-only `.length` text. Every threshold reads `woodlandSummary`. |
| R06 Persistence | PASS | One key `ccf.multi.tutorial.v1`. Every storage call is wrapped in try/catch. Group 3: reload resumes, Reset removes only the tutorial key (sentinel survives), corrupt and blocked storage leave a working in-memory tutorial. |
| R07 Save independence | PASS | No `save`/`load`/`saves`/`economy` or `fetch` in `tutorial/`. Group 3: slot-file SHA-256 identical across progress, Load and Reset. Save tests 99/99. Anchors intact. |
| R08 Respectful opening | PASS | Group 1: three exact choices, no Beginner/Expert (also a repo-wide grep: only a comment mentions them), discard confirmation on Guide me, decline leaves the woodland untouched. |
| R09 Prompt line | PASS | Group 3 "R09 prompt changes neither header nor notice height" at both viewports. |
| R10 Learn pane | PASS | Group 3 "Show me how preserves engine and selection" on every step. "Why does this matter?" is only added when `EXPLANATIONS[step.explainId]` exists (`runner.js:299`). |
| R11 Pane discipline | PASS | Group 3 "map click opens Tree" on each pick. Wave transitions leave the Work Plan and Results panes active. |
| R12 Progressive simplification | PASS | My probe at 1280×720: the hidden set is Skip, Inspect, Navigator/Trees/Results/Details tabs and Inspect Cell. The visible set is both lenses, Tree, Work Plan, Learn, Advance, History, Money, Re-read, New woodland, Saved games and Select Tree. Hotkeys 3, 4 and 5 left the active lens visible. The one `aria-pressed="true"` control reported as not visible is in the inactive Navigator pane, not hidden by simplification. Group 3: Show all controls and Simplify again. |
| R13 Spotlights | PASS (partial: see below) | Class-only CSS (`outline` and `box-shadow`). My probe: the spotlighted lens button receives the hit test, there is no full-viewport blocking overlay, and Escape removes the spotlight while the step stays on `trees`. **Not independently verified:** Tab order with and without the spotlight (my probe was inconclusive, because the second sequence started from a different focus origin). |
| R14 Fit and Escape | PASS | Group 3 at both viewports: no horizontal scroll, one tab row on every step, the Crop action, ranks 1–5 and Add fit without scrolling, the Escape order dialog, explanation, spotlight, legend, History. Escape leaves tutorial progress and the Work Plan unchanged. The screenshot `vp1280-group3-tree-fold-1280x720.png` confirms the fold. See F7. |
| R15 Border ruler | PASS | Group 2 at both viewports: Rack 1 0/10/20 m, Rack 2 20/30/40 m, ticks outside the outline, constant on-screen size at Fit and maximum zoom, ruler present on the 5-rack preset. See F5 (north labels omitted in the multi-lane renderer). |
| R16 Spacing ring | PASS | Group 2: present for a Crop Tree and during a selection step, absent otherwise, `r` equals 10 map metres, a click inside the ring selects the clicked tree. CSS `pointer-events: none` on `#ruler`, `#spacing-ring` and `.spacing-ring`. |
| R17 Whole-woodland summary in C# | PASS | `WoodlandStandSummary.cs`: mean = Σ DBH / living count. Basal area = Σ DBH²·π/40000 / Σ area. I hand-checked the two-area case: 1400π/40000/0.75 = 0.146608, equal to the pinned constant. Dead trees excluded. One-area case equals `WorkRules.Summarize`. Built from all areas of the session root (`WoodlandExtrasOf(MultiAreaSessionView root)`). Group 2: header chip equals the formatted summary and an independent oracle. |
| R18 Starter woodland | PASS | Group 1: 288 living, 2×144, 0.16 ha, Year 0, Money On, recipe echo, process toggles off. Lesson `starter` matches the spec's field table. U-05 equivalence (explicit vs omitted `siteMoisture`) is not measured, as the handoff says. |
| R19 Rack terminology | **FAIL** | F1: the 3+ rack map subtitle still shows `Lane A`. Also "5 lanes" in the mini-map, the load receipt and the new-woodland banner. The 2-rack starter is clean (group 4 `["Rack 1","Rack 2"]`). |
| R20 Chapter 1 lesson | PASS | My script: 13 steps in order, copy character-identical to Appendix A.1. Group 3 completed all three waves through real Crop, Add, Approve, Execute, Advance and History at both viewports (Years 4, 8 and 12), and the lesson marked complete. |
| R21 Controls path | PASS | Six steps, copy identical to Appendix A.2. Group 1 completed it on the default woodland with the session unchanged. |
| R22 Then vs. Now | PASS | Group 3: Then equals the engine picture at capture, Now equals the latest view, no delta text, mismatch shows no numbers. |
| R23 Guardrail 7 | **FAIL** | F2: `NOT RECORDED` in the Money Off confirmation. F3 and F4: the disclosure was replaced and three existing assertions were not updated. Group 4 passes 54/54 but does not scan these surfaces (F6). The test-diff inspection found no weakened assertions (section 6). |
| R24 Toolchain and build | PASS | SDK 8.0.134. All builds 0 warnings, 0 errors. |
| R25 Core, Save, anchors | PASS | Core 360/360, Save 99/99, nine anchors intact (source pins and my Core stdout). The Core count rises by the five new tests. |
| R26 Targeted Edge suite | PASS | `OVERALL: PASS (400 passed, 0 failed)`, both viewports, groups 1–4, fresh servers each. |
| R27 File boundary | PASS | 40 files, nothing under a protected path. The `wwwroot` tree is unchanged (`dabdbd7…8378`). The four `specs/multi-2d-tutorial-part1-v1/*` files (`spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md`) sit outside the literal plan §8 list. The handoff discloses this, and F19 permits `specs/multi-2d-`. |
| R28 Handoff and honesty | PASS (with the overstatements in F1, F2 and F3) | The file exists at the required path and says "IMPLEMENTED", not integrated or verified. It lists what was not run. The "audit covered the UI sources" and "exhaustive" claims are not supported by F1–F3 and F6. |

**Counts: 26 PASS, 2 FAIL (R19, R23), 0 NOT TESTED.**

## 6. Adversarial checks asked for

- **Protected paths.** None touched; `wwwroot` tree id unchanged (section 2).
- **Test weakening (the three existing test files).**
  - Every hunk is a player-visible string.
  - Some became stronger: `skip0.sub.includes('Quiet observation') && …includes('GAMEPLAY CALIBRATION')` → `skip0.sub === 'Quiet observation'`; `skip8.sub.includes('Fell Yr 4') && …` → `=== 'Review (Fell Yr 4)'`; `skip12.sub.includes('overdue')` → `=== 'Review (overdue)'`.
  - History pill assertions changed uppercase codes to the new labels, with the same element and the same "present" strength.
  - `drive-phase2a.mjs`: `'All lanes'` → `'All racks'`.
  - API assertions are untouched: the `calibrationNote` `GAMEPLAY CALIBRATION` checks at `ui-smoke-multiarea.sh:754-756,791,969` are still there.
  - I found **no loosened, deleted or vacuous assertion**.
  - The problem is the opposite: assertions that should have changed were not changed (F4).
- **Zero browser math (R05).** No forestry quantity is computed in JavaScript. Thresholds read `view.woodlandSummary.cropTreeCount`. `baseline.reviewTargetYear` comes from the engine's `reviewPreview.suggestedTargetYear` (comparison only).
- **Fail-closed (R04).** Unknown id, missing params and missing engine data each return `false` (code read and group 1). See F8.
- **Persistence and save independence (R06, R07).** One key, one-way progress, no save/load/saves/economy-session calls from `tutorial/`.
- **Guardrail 7 (R23).** The forbidden phrases `GAMEPLAY CALIBRATION`, `ENGINE READOUT`, "not calibrated PAR", `Hegyi`, `Part 2 slot` and `StormModel 1` are absent from live copy. The remaining source hits are code identifiers, `data-explain` ids, comments and API-key lookups. API codes and the glossary are exempted, not deleted. The exceptions are F1, F2 and F3.
- **R17 correctness.** The C# and the unit tests are right (R17 row).
- **R15/R16.** Labels are engine world coordinates. Ticks sit outside the outline. The ring is 10 world metres and non-interactive (R15 and R16 rows). F5 is the only deviation.
- **R08/R12/R14.** No Beginner/Expert labels. No `aria-pressed="true"` control is hidden by simplification. Escape never changes tutorial progress or the Work Plan.
- **Rack naming.** Engine ids, labels, manifest and save bytes are untouched. `DisplayLabel` is a trailing additive DTO field computed from area order. The C# diff has no manifest or save change, and Save tests plus the anchors confirm it. The display naming defect is F1.
- **Scope honesty.** F1, F2 and F3 are three places where the handoff's "audit covered" and "limited to live strings" claims are stronger than the evidence. No requirement was dropped.

## 7. What I did not verify

- **Tab order with and without the spotlight (R13).** My probe was inconclusive. I did not re-run the worker's supplemental 1280×720 witness, so I did not independently verify it.
- **The root cause of the J04 to J99 cascade in `ui-smoke-multiarea.sh` (F4).** I identified only J03, F2b, F2c and F2g as deterministic.
- **Edited string assertions in `phase1-time-history-ui/drive-step2.mjs` and `phase2a-ui/drive-phase2a.mjs`.** I inspected the hunks but did not run those drivers.
- **Other outside-diet scripts.** `tests/ui-smoke.sh`, `build/2d-gate/selftest.sh`, S0a asset identity, `js-reconstruct.mjs`, and every other Edge driver.
- **Whether the New Woodland dialog's preset list shows "lanes".** The `#announce` text comes from the same server strings. My probe scanned panes, not that dialog.
- **Rendered screenshots.** I looked at two of the 14 (the 5-rack map and the 1280×720 tree fold). I did not review the other 12 beyond the assertion output.
- **Screen readers, physical display sizes and other browsers.** Edge only.
- **U-05** (explicit vs omitted `siteMoisture`) and **U-10** (review interval other than 4 years). Both are open, as the handoff says.
- **The base Core count of 355.** I did not run the base Core suite.
- **Unity and 3D.** Not applicable and not run.

## 8. Checklist: items I personally verified

I did not edit `specs/multi-2d-tutorial-part1-v1/checklists/requirements.md`. The brief allows me to write only this file. The 33 boxes there are all still unticked on the candidate. This is the list I would tick, and nothing outside it.

- [x] R01 R02 R03 R04 R05 R06 R07 R08 R09 R10 R11 R12 R14 R15 R16 R17 R18 R20 R21 R22 R24 R25 R26 R27: evidence in section 5.
- [x] R13, except the Tab-order sub-claim.
- [ ] R19: FAIL (F1).
- [ ] R23: FAIL (F2, F3, F4).
- [x] R28: the file and its status words exist. The overstated audit language is recorded in F1–F3.

## 9. Overall verdict

**NEEDS CHANGES.** There are 4 MAJOR findings (F1, F2, F3, F4) and 0 BLOCKING findings.

- **What is sound.** The architecture, checks, persistence, summary maths, ruler and ring geometry, and the 13-step lesson copy are correct and verified by me. Builds are clean, and Core 360/360, Save 99/99, the nine anchors and my own Edge run (400/0) all pass.
- **What needs fixing.**
  - Two named Guardrail 7 and rack-naming requirements are broken on surfaces the worker's scan does not visit (F1, F2).
  - A mandated honesty disclosure was silently replaced (F3).
  - An existing regression suite went from 377/0 to 313/19 (F4).
- **How small the fixes are.** F1 and F2 are one-line text fixes, plus a wider scan. F3 is restoring one expression. F4 follows from F3 and from updating two assertions. A re-review needs the F4 script back at 377/0 or a documented stand-in fix.
