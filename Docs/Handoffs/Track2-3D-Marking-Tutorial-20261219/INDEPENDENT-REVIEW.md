# Track 2 — Independent Review: Interactive 3D Tree Marking + Scenario 1 Tutorial

- **Reviewer:** Claude Opus 5.5, effort high, fast mode. Fresh thread with no shared history with the author. Same model family
  as the author, under the owner's override.
- **Commit reviewed:** `ce8cf0d61aa507d117b616393d8c548e11ac267a` on `docs/track2-3d-marking-tutorial-spec-20261219`
  (confirmed equal to `origin/docs/track2-3d-marking-tutorial-spec-20261219` after `git fetch origin --prune`).
- **Base:** `300d6796ea990a0dd991292db33662d88b618711` (`origin/integration/2d-sim`, confirmed). The merge-base of the branch
  and the base is the base itself.
- **Unity reference:** `origin/feat/unity-ccf-bark-paint-marks-20261218` = `2e156ee5284b1648f7b2367db50982796901be38`
  (confirmed). `ade44801`, `dc825604` and `4fd52def` are ancestors (`git merge-base --is-ancestor`).
- **Date:** 2026-12-19.

## Method

1. Read every deliverable in full: the audit, the author handoff, specs 01–04, and the prototype and smoke-harness source.
2. Cross-checked the claims with `git show 300d6796:<path>` and `git show 2e156ee5:<path>`, reading the cited line ranges.
   This covered every bridge route and JSON field, refusal codes, lease and walk states, launcher fields, CLI flags and tests,
   Unity keys, HUD, observe-only gating, paint heights, colours, repeats and the slash geometry, every tutorial step id and gate,
   the account-link locations and digests, and the file paths and gate commands in spec 04.
3. Checked the specs against each other: contract 2 against the audit's gap list, lane fences against real paths, and overlap
   between lanes.
4. Fence and privacy: `git diff --name-only`, then a grep of the files and of every commit message for home paths, e-mail
   patterns, GitHub URLs and the account name; I also checked the terminology.
5. Prototype: ran it in **headless Microsoft Edge** (Chromium; fresh throwaway profiles outside the repo, file URLs,
   `--allow-file-access-from-files`). I ran (a) the author's `smoke-harness.html` as committed, and (b) my own independent
   harness. My harness ran against a byte-identical scratch copy of `index.html` outside the repo and drove the page through its
   own key handlers and buttons. I also took (c) rendered screenshots and (d) `getComputedStyle` / `elementFromPoint` probes.
   The T3 preview browser accepts only http(s) URLs, and I did not start a server. Node.js is not installed, so no `node --check`
   ran. Edge parsing and executing the script with zero errors is the syntax evidence.
6. I ran no Unity, no dotnet, no repository test suite and no desktop launcher. This review makes no claim about runtime
   behaviour of the game.

## Findings

### BLOCKING

**B-1 — Prototype: no dialog ever hides, so its core flow is broken on screen and with the mouse.**
`preview/index.html:80` sets `.modal { … display: flex; … }`. Author CSS beats the user-agent `[hidden] { display: none }` rule,
and the page has no `[hidden]` override. So all five dialogs render all the time, whatever their `hidden` attribute says:
`openDlg`, `noDesk`, `briefing`, `welcome` and `pause` (`index.html:170`, `:175`, `:182`, `:201`, `:205`). Observed in headless
Edge:
- **On first load in Flow A**, the **Flow B** briefing ("In Flow B your opening walk is interactive…") covers Management, with
  the opening and no-desktop dialogs stacked under it. `elementFromPoint` at the centre of **Walk This Rack in 3D** returns
  `#briefing`, so a mouse user cannot click it.
- **In the walk**, an empty "Paused" card and the welcome card stay drawn over the scene at all times, even after Start
  Walking. Two 72 % dim layers hide the forest. The topmost element over **Start Walking** and over the hover bar is `#pause`.
- **After Return to Management**, the topmost element over the Work Plan's **Approve** button is `#briefing`. The staged Work
  Plan that the owner asked to see sits behind the overlays.

The author's harness reports 27 PASS only because it checks the `.hidden` *property* and calls `element.click()` from script.
It never checks what is drawn or what the pointer can reach. The keyboard path (Enter, Esc, Left/Right, C/H/X) still works.

**Reproduce:** open `preview/index.html` in Edge or Chrome and look at the first screen: the Flow B briefing is drawn in Flow A.
Or run, in the page console, `getComputedStyle(document.getElementById('pause')).display` → `"flex"` while
`document.getElementById('pause').hidden === true`.

**Fix (one line):** add `[hidden] { display: none !important; }` (or `.modal[hidden] { display: none; }`) to the page CSS. Add a
harness assertion on computed `display` (or `elementFromPoint` over `walkBtn` / `welStart`) so the harness catches this next
time.

No other BLOCKING findings.

### NOTES (not a reason for another round)

- **N-1 Off-by-one line cite.** Spec 01 §1.1 cites `Marteloscope.cs:186` for "Trunk cavity (age ≥ 60 and DBH ≥ 40 cm)". At
  `300d6796` the rule is on line 187 (`git show 300d6796:Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Marteloscope.cs | sed -n 187p`).
  The content is correct.
- **N-2 Objective target vs gate.** The `walk-mark` gate completes at 1 rival (`completeAt.PendingFell: 1`), but the card target
  is 2. So the card shows "· Done" and "Esc → Return to Management" while "Competitors marked: 1/2" is not yet ticked. The
  prototype does the same (`index.html` `walkProgress` vs `renderHud` `met`). Spec 02 §3.3 is deliberate about this, but spec
  01 / 03 should say in one line that 1/2 is "enough to continue". Otherwise playtesters may read it as a bug.
- **N-3 Audit §2.3 wording.** "Closing the desktop window during a walk asks first". `Home.xaml.cs:271` asks whenever
  `children.HasSession`, i.e. whenever the server or a walk is running, not only during a walk. It is a harmless over-narrowing.
- **N-4 Where Lane D gets `rivalsOf` in browser-only play.** Spec 04 Lane D says the link data comes from "the
  snapshot-equivalent read the page performs after return". In browser-only play there is no return. The amended
  `rack1-framework` gate (spec 01 step 10) must still work there (BR-1). Spec 04 should state the source plainly, e.g. the page
  calls `GET api/unity-bridge/rack-snapshot?rack=0` (a GET, so no lease or writer guard applies, `MultiApi.UnityBridge.cs:47`,
  `:159`). Otherwise BR-1 depends on a 3D walk.
- **N-5 Lane C fence vs spec 03.** Spec 03 AX-3 puts a 100/125/150 % text-scale choice in the pause card. Spec 03 §5 also
  re-describes the pause card. Both live in `Assets/ForestPrototype/UI/StandaloneSessionMenu.Walk.cs` (`PauseCard`,
  `:206-219`), which is not in Lane C's writable fence; only `Welcome.cs` is. Either add `Walk.cs` to the fence or mark AX-3 as
  later than V1.
- **N-6 "Hollow/fungi" Habitat tree.** The prototype's Habitat-candidate tree (T07) is forked with bracket fungi and has no
  hollow. This is right for the engine: a cavity is impossible at starter age (`Marteloscope.cs:187`), fungi are display-only
  (`4fd52def`), and the inspect card says so as ASSUMPTION — NEEDS RESEARCH (`index.html:882-883`). The deviation from the
  owner's "hollow/fungi" wording is justified and labelled.
- **N-7 Spec 03 §2 wording.** "always the same four, in this order" is followed by six chips (C, H, X, Backspace/U, E, Esc).
- **N-8 Audit §5 observation confirmed by reading.** `walk.test.mjs:11` expects
  `'Returned from 3D walk — no new marks staged'`, but `walkSummary` returns only the title when `changes` is empty
  (`walk.js:10`). I did not run it (no Node). The test probably fails at `300d6796`, as the audit says.

## Verification record (claims checked against code)

| Area | Checked | Result |
|---|---|---|
| Bridge routes | `status`, `lock`, `unlock`, `walk` GET/POST, `walk/cancel`, `rack-snapshot`, `proposals` (`MultiApi.UnityBridge.cs:47-53`) | Match the audit |
| Lease/walk | 60 s lease, 15 s heartbeat, states opening/walking/returned/cancelled/expired, late-cancel guard, `changes` empty while walking (`:17`, `:73-81`, `:120-139`; `MultiApi.Walk.cs:19-35`, `:85-92`) | Match |
| Snapshot tree record | `treeId…approvedFell`; no `timberQualityClass`/`crownVigor`/`defectNote`; no `observeOnly` emitted (`:178-191`, `:227-236`) | Match |
| Proposals | marks enum, `DuplicateProposal`, `WorkPlanAlreadyApproved`, per-item lease recheck, ClearMark priority Crop→Habitat→Pending, fixed reason "Proposed in the 3D view.", no Approve/Execute (`:316-397`) | Match |
| Engine rules | `CropTreeRetained`/`HabitatTreeRetained` (`Commands.Fell.cs:27-31`); Crop clears Habitat (`Commands.Crop.cs:24-31`); Habitat clears Crop, Fell/Prune refusals (`Commands.Habitat.cs:23-39`); session-only Habitat (`StandRecords.cs:3-5`); Crop and Pending saved (`Phase1SaveCodec.cs:222`, `:250-259`) | Match |
| Tutorial gate | `rack1ReleaseLinks` from `batch.kind === 'competitors'` only (`checks.js:392-407`); `cropTreesMarkedAndReleased` counts any pending Fell (`:347-371`) | Match |
| Launcher | five allowed fields; only literal `false` enables marking; walkKind raw-text match; flag order url, rack, observe-only, kind (`RackWalk.cs:11`, `:56-58`, `:72-85`); tests `WalkChecks.cs:113-135`, `Tests/Program.cs:148`, `smoke.ps1:143-148` | Match |
| Return/crash | `ReturnToMap` (`Home.xaml.cs:106-126`), UnexpectedExit copy (`:98`), `ReleaseAsync` posts `walk/cancel` only for the same current walk (`WalkRegistration.cs:43-64`), Busy path (`Children.cs:29-33`) | Match (N-3 wording) |
| Account links | `git grep -i github` on `Tools/CcfUnifiedLauncher` at `300d6796` is empty; two distinct account URLs at `TrustTables.cs:59,60,65,66,71,72,105,106` and `Core.Tests/Program.cs:192-193` (asserted `:201-202`); digests printed only by `Cli/Program.cs:44`, `:53` | Match |
| Unity keys | C/H/X/Backspace (`RackStand.cs:255-256`), E (`:248`), F5/F9 notice (`:249-253`), Esc/F10 pause in walk mode (`StandaloneSessionMenu.cs:80-84`), U = uproot forced off (`ForestPlayer.cs:266-270`), 4 m raycast and capsule radius DBH/200 (`RackStand.cs:134-137`, `:243`), `Accepted` client mirror (`:235-238`) | Match |
| HUD | two-line bar, "· Staged" badge, "View only" / "Work Plan approved · View only" / "N changes staged" (`RackWalkHud.cs:51-77`; `RackStand.cs:270-276`); reticle only when not observe-only; rich text off (`RackWalkHud.cs:42`) | Match |
| Paint | Crop 2.0 m blue (0.08, 0.52, 1.0) band 0.32 × 0.28 m ≈ 9 cm, 4 repeats; Habitat 1.5 m white triangle 3 sides below 30 cm DBH else 4; Fell 2.0 m orange (1.0, 0.36, 0.035), 2–4 repeats ≈ 22 cm each (`RackPaintMarks.cs:12`, `:147-150`, `:264-268`, `:297-301`, `:333-336`) | Match |
| Slash angle | Recomputed: stroke 0.70 × tile width across, 0.62 × tile height up, height = min(0.28, 1.1 × width) → atan(0.70 / 0.682) = 45.75°; the cap starts near 1.02 m circumference; ≈ 50.4° at 1.2 m and ≈ 57.7° at 1.57 m | Audit's INFERRED values correct |
| ade44801 | try/Skip, one warning per reason, unsupported GPU readback (`RackPaintMarks.cs:115-143`) | Match |
| Forms | Habitat → `Habitat`, Crop → `CropInterior`, else hash → CropReleased/Wolf/interior mix incl. Forked/ForkedB/BrokenTop (`RackSitkaForms.cs:9-42`) | Match |
| Tutorial | every Stage 1–5 step id and gate in audit §4.3 (`01-reading-releasing.js`, `02-next-generation.js`); starter recipe; storage key `ccf.multi.tutorial.v1` (`persistence.js:12`; `Preferences.cs:11`); `FIRST_THINNING_DONE` / `migrateDoneIf` exist; no lesson mentions 3D; intro walk observe-only `intro`, rack walk `rack`, browser-only skip (`walk.js:226-253`; `runner.js:1568-1641`) | Match |
| Spec 02/03/04 refs | `ReadMarteloscope` (`Commands.Habitat.cs:71-74`); Tree tab form fields (`MultiApi.View.cs:438`); top-5 competitors (`PlayerCompetitionDiagnostics.cs:63`); save route (`MultiRoutes.cs:223`); bridge routes registered last (`:304`); `inspector.js:243-247`; Tab readers (`ScenarioOneManager.cs:586-591`, `ScenarioOneUiRoot.cs:363`); `WalkTheStand.cs:1-14`; `PauseCard` (`StandaloneSessionMenu.Walk.cs:206-219`); `RackControls` (`StandaloneSessionMenu.Bridge.cs:102-109`); 1.45 s close budget (`:70`) | Match |
| Spec 04 paths/gates | all writable files and test scripts exist at the cited commits; `Bridge/**` absent at `300d6796`; `WalkOverlays.uss`, `InputSystem_Actions.inputactions`, `WoodlandWalkProbe.cs` (`CCF_WALK_HD`, `CCF_WALK_OUTPUT`) exist at `2e156ee5`; README gate commands (`UnityBridge.Tests/README.md:85-92`); Core.Tests dll path (`2d-gate.sh:602`) | Match |

**Consistency:**
- Contract 2 (spec 02) closes G-B1…G-B9 and G-B11. G-B10 (Habitat persistence) is left as OD-4 with tutorial copy BR-5.
- The four lane fences do not overlap. Lane B's `TrustTables.cs` / `Core.Tests` lines are disjoint from Lane A, which forbids
  `Core/**`.
- No contract puts a forestry rule in Unity: SST-3 removes the `Accepted` mirror, and every refusal comes from an engine code.
- No save change is proposed (SV-1…SV-4). Spec 04 adds a byte-identical save check.
- Forestry content is labelled throughout: SOURCE CONVENTION, ENGINE FACT, GAMEPLAY CALIBRATION, or ASSUMPTION — NEEDS RESEARCH
  (fungi). I found no unlabelled invented rule.

## Checks run

| Check | Result |
|---|---|
| `git rev-parse origin/docs/track2-3d-marking-tutorial-spec-20261219` | `ce8cf0d6…` ✓ |
| `git diff --name-only 300d6796 ce8cf0d6` | 8 files, all under `specs/interactive-3d-marking-tutorial-v1/**` or `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261219/**` ✓ |
| Privacy grep of files (home paths, e-mail pattern, GitHub URLs, account name, local username) | No hits. The audit uses `<owner>` placeholders ✓ |
| Commit messages `300d6796..ce8cf0d6` (author/e-mail/body) | Placeholder author with an `.invalid` domain and the Co-Authored-By trailer only ✓ |
| Terminology | Player-facing copy says "racks"; "lane" appears only as the name for implementation work streams ✓ |
| Prototype offline check (grep `http`, `src=`, `href=`, `@import`, `url(`, `fetch`, `XMLHttpRequest`, `WebSocket`, `<link`) | Only the SVG namespace string and internal `url(#…)` fills ✓ |
| Script syntax | Parsed and executed by Edge (Chromium) with zero `error` events. `node --check` not run (no Node) |
| Author `smoke-harness.html`, headless Edge | 27 PASS, 0 FAIL, `ERRORS: none` (reproduced) |
| Reviewer harness (scratch copy, headless Edge), 42 assertions | All PASS, `ERRORS: none`. Flow A: opening dialog, Enter dismisses the welcome, C with no aim shows a toast, ArrowRight aims T14, hover bar line 1 traits and line 2 keys incl. `[Backspace/U]`, C staged then confirmed, blue ring drawn, X on Crop refused with toast, H on T07, X on Habitat refused with "Habitat Trees are protected…" and the triangle kept, X on T19 draws 2 slashes at 45°, objective ticks and adds "Return to Management", Tab collapses to "Objective 2/3", 1280×720 one-line card, F10 pause → **Return to Management** button → step `walk-review`; Work Plan lists Tree 14, 7 and 19 "awaiting your approval" with a "Competitor of…" reason; top bar "draft (not approved)"; **clicking Approve changes nothing**; receipt "3 marks staged". Flow B: briefing → Begin → interactive walk → marks → return → `b-review` |
| Computed-style / pointer probe | **FAIL → B-1**: all five `.modal` elements `display:flex` while `hidden`; overlays intercept the Walk button, Start Walking, the hover bar and Approve |
| Rendered screenshots (1600×950) | First screen shows the Flow B briefing over Flow A Management; the walk shows the empty "Paused" card over the welcome card |
| Unity / dotnet / repository tests / launcher | **Not run** (out of scope for a docs review; not available here) |

## Summary

The audit is accurate and well evidenced. I found no hallucinated endpoint, flag, key, number, path, step id or gate, and its
VERIFIED / INFERRED labels are honest. Specs 01–04 are complete, consistent, keep all forestry rules in the C# engine, and
leave save files untouched. The only blocking issue is the prototype's CSS: dialogs never hide, so the storyboard the owner is
meant to click through is broken on screen. The fix is one CSS line plus a harness assertion. The notes are optional.

INTEGRATION DECISION: NEEDS CHANGES
