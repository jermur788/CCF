# Track 2 — Specification Close-out: Interactive 3D Tree Marking + Scenario 1 Tutorial

- **Status:** **Track 2 specification closed — ready for implementation, not implemented.**
- **Date:** 2026-12-19
- **Branch:** `docs/track2-3d-marking-tutorial-spec-20261219`
- **Spec base (audit):** `origin/integration/2d-sim` at `300d6796ea990a0dd991292db33662d88b618711`
- **Written on top of:** `703959d68af31c8da7403f587380c4c9560e67c4` (owner decisions 1–6), plus the Decision 4 follow-up
  commits listed below. The remote branch tip matched `703959d6` after `git fetch origin --prune` before this work began.
- **Merge rule:** this branch is **not** to be merged into `integration/2d-sim` or `main` without the owner's say-so.

No code, scene, prefab, save format, package or coordination file was changed on this branch. It holds an audit, four
specifications, handoffs, reviews, owner decisions and an offline HTML storyboard.

## 1. Files

### `specs/interactive-3d-marking-tutorial-v1/`

| File | What it is |
|---|---|
| `01-product-design-and-tutorial-flow.md` | Player-facing design: Flow A (hybrid) vs Flow B, the Scenario 1 step script (new `walk-mark` and `walk-review`, amended steps), copy, gates and product acceptance criteria. |
| `02-technical-architecture-and-bridge-contract.md` | Bridge contract 2: walk registration with objective, rack-snapshot additions (`form`, `candidate`, `rivalsOf`, `progress`), live proposals, idempotent retry, failure handling. Rules stay in the C# engine. |
| `03-3d-hud-controls-and-accessibility.md` | In-stand objective card, two-line hover bar, spray can and mouse rules (SP-1…SP-19), refusal wording, keys, accessibility and render checks. |
| `04-phased-implementation-and-verification-plan.md` | Lanes A–D with writable fences, gates, rollback, and the native Windows playthrough checklist. |

### `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261219/`

| File | What it is |
|---|---|
| `00-LIVE-CODEBASE-AUDIT.md` | Read-only audit of the 2D engine, bridge, tutorial and Unity walk code at the base commits, with file/line citations. |
| `AUTHOR-HANDOFF.md` | Author handoff for the first spec set and prototype; lists open decisions OD-1…OD-5. |
| `INDEPENDENT-REVIEW.md` | First independent review (NEEDS CHANGES: B-1, dialogs never hidden in the prototype). |
| `REPAIR-HANDOFF.md` | One bounded repair round for B-1 and the review notes. |
| `RE-REVIEW.md` | Narrow re-review of the repair round (APPROVE). |
| `MOUSE-CONTROLS-HANDOFF.md` | Handoff for left-click spray / right-click clear in the 3D walk (specs and prototype). |
| `MOUSE-CONTROLS-REVIEW.md` | Independent review of the mouse-controls delta (APPROVE). |
| `OWNER-DECISIONS.md` | Owner decisions 1–6 and the Decision 4 follow-up (2-competitor gate); carried review notes; base-moved rule. |
| `TRACK2-SPEC-CLOSEOUT.md` | This file. |
| `preview/index.html` | Offline storyboard/HUD prototype with a mock engine. Not game code; labelled PROTOTYPE MOCK. |
| `preview/smoke-harness.html` | Headless-browser smoke harness for the prototype (synthetic events; prints RESULTS … END). |

## 2. Branch history and review verdicts

Commits from the base `300d6796` to the close-out, oldest first:

| Commit | Subject |
|---|---|
| `77fb024e` | docs(track2): live codebase audit for 3D marking and Scenario 1 tutorial |
| `eaae571a` | docs(track2): draft four-file spec for interactive 3D marking and tutorial |
| `2247c5d3` | docs(track2): offline storyboard and HUD prototype for 3D rack marking |
| `44914bf0` | docs(track2): add prototype smoke harness; reword account-link shapes |
| `ce8cf0d6` | docs(track2): author handoff for 3D marking and tutorial spec |
| `e60bdb08` | docs(track2): independent review |
| `8d5cafa4` | fix(track2 prototype): hide dialogs that carry the hidden attribute |
| `b2452612` | fix(track2 prototype): close walk dialogs on return and restart |
| `46600a1a` | test(track2 prototype): harness checks drawn dialogs and mouse reach |
| `9c92131e` | docs(track2 specs): rival list source in browser-only play; Walk.cs in Lane C fence |
| `9607e8ee` | docs(track2): repair handoff for review B-1 |
| `4f82414b` | docs(track2): independent re-review |
| `75c3e1a8` | prototype: left-click sprays the chosen colour, right-click clears (3D walk mock) |
| `a7f6ada6` | prototype: keep the refusal toast above the wrapped hover bar |
| `2ab59f96` | specs(track2): mouse marking in the 3D walk (left-click spray, right-click clear) |
| `b66af39a` | docs(track2): mouse controls handoff (left-click spray, right-click clear) |
| `ace93537` | docs(track2): independent review of mouse controls |
| `703959d6` | docs(track2): record owner decisions 1-6 |
| `b9d23fdc` | specs(track2): walk-mark gate requires 2 competitors (spec 01) |
| `da4a6c89` | specs(track2): 2-competitor completion in specs 02 and 04 |
| `38cd77b9` | prototype(track2): walk-mark completes at 2 competitors, not 1 |
| `7d6a9aa2` | docs(track2): record Decision 4 follow-up (gate requires 2 competitors) |
| (this commit) | docs(track2): Track 2 specification close-out |

Review verdicts, quoted verbatim from the review files:

| Review file | Commit reviewed (from the file) | Verdict line |
|---|---|---|
| `INDEPENDENT-REVIEW.md` | `ce8cf0d61aa507d117b616393d8c548e11ac267a` | `INTEGRATION DECISION: NEEDS CHANGES` |
| `RE-REVIEW.md` | `9607e8ee7cdd317cc5c2c0376b092ea3c360b151` | `INTEGRATION DECISION: APPROVE` |
| `MOUSE-CONTROLS-REVIEW.md` | `b66af39a2f48c2783091af8f8f7b6c1426bf7302` | `INTEGRATION DECISION: APPROVE` |

The owner decisions (`703959d6`) and the Decision 4 follow-up (`b9d23fdc`…`7d6a9aa2`) were not independently reviewed.
The follow-up was checked only by the prototype smoke harness (§5).

## 3. Owner decisions

Recorded in full, with the owner's words, in `OWNER-DECISIONS.md`.

| Decision | Closes | Outcome |
|---|---|---|
| 1 — Tutorial order | OD-1 | Flow A: the `Begin Scenario 1` opening walk stays observe-only; concepts taught overhead first, then live marking in Walk This Rack in 3D. |
| 2 — Two leftover account links | OD-2 | Replace with repository-internal paths in Lane B; accept the new checksums; inherit the 2D privacy scrub. |
| 3 — Habitat marks on save/load | OD-4 | No save change in Track 2; warning in tutorial text; separate follow-up save task. |
| 4 — 3D tutorial targets | OD-5 | 1 Crop Tree, 1 Habitat Tree, 2 competitors; optional Stage 5 3D step omitted. |
| 5 — "Minor sweep" stand-in model | OD-3 | Closest clean tree model; no new art without an approved asset brief. |
| 6 — Mouse defaults | Mouse-controls defaults | Confirmed as recorded. |
| Decision 4 follow-up (2026-12-19) | Card/gate mismatch | The completion gate now requires 2 competitors, matching the card: spec 01 `rackMarksSinceBaseline{ rack: 1, crop: 1, habitat: 1, rivals: 2 }`, spec 02 `completeAt.PendingFell: 2`, spec 04 checks and the prototype follow. |

The targets are owner-approved gameplay calibration, not a forestry rule. Tutorial copy must not present "two competitors per
Crop Tree" as a silvicultural standard.

**Open note for Lane D (from the follow-up, not a new rule):** the gate counts any newly pending Fell in Rack 1, so it can
reach 2 whenever the rack has two unmarked trees the engine accepts for Fell. The copy asks for "two of its rivals", and spec
01 has no rule for a Crop Tree that the engine ranks with fewer than 2 competitors. Lane D checks on live Rack 1 data whether
every plausible Crop candidate has at least 2 `rivalsOf` entries and reports it; if one does not, the owner decides.

## 4. Model provenance

Every authoring, repair, review and decision-recording step on this branch was done by Claude Opus 5.5 in fast mode, each in
its own thread. The reviewers were fresh threads with no shared history with the author, but the **same model family** as the
author; that was allowed by owner override, and it is weaker independence than a different model family.

## 5. What was never verified

- **Unity:** no Unity Editor, import, compile, play mode or rendered review was run for any part of this branch.
- **dotnet:** no build or test of the C# engine, bridge or tests.
- **Repository test suites:** none run (`tests/tutorial-s1-50yr`, `tests/walk-rack`, `2d-gate.sh`, Core.Tests, Unity tests).
- **Launcher / desktop app:** not run.
- **Physical mouse:** not used; the prototype's mouse checks are synthetic events in headless Microsoft Edge.
- Engine and Unity behaviour cited in the audit and specs was read from code at the cited commits, not run.

The only checks run for the close-out were: the prototype smoke harness in headless Edge (229 PASS, 0 FAIL, ERRORS none on
the final commit), `git diff --name-only` for the fence, and the `git grep -c` count in §6 (b).

## 6. Preconditions before any implementation lane starts

a. **The weekend itch.io build ships first.** No Track 2 lane starts before it.

b. **The 2D privacy scrub of the two account links has landed on `integration/2d-sim`.** It has not yet. Re-checked for this
   close-out after `git fetch origin --prune`:

   | Ref | `TrustTables.cs` | `Core.Tests/Program.cs` |
   |---|---|---|
   | `origin/integration/2d-sim` = `cfbb8279b7fe5c06a49f9843a3f281de670a550f` | 8 | 2 |

   Command: `git grep -c -i "github\.com/" origin/integration/2d-sim -- Tools/MultiRackSitkaP1Lab/src/Core/TrustTables.cs
   Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Program.cs`. The counts match the earlier record in `OWNER-DECISIONS.md`
   Decision 2. The scrub has landed when the same command returns no matches in both files.

c. **Lanes start from the live integration tip**, not from the audit base `300d6796ea990a0dd991292db33662d88b618711`, and
   re-verify every file/line citation they rely on from `00-LIVE-CODEBASE-AUDIT.md` and specs 01–04 before editing. A citation
   that no longer holds is reported in the lane handoff, not silently re-pointed. Lane C keeps its own base rule from spec 04
   (the bark-paint branch) and re-verifies its Unity citations the same way.

d. **Lane locks are recorded in `Docs/Project/coordination/active-tasks.md` by the coordinator at that time.** This branch
   does not edit that file.

Carried notes for the lanes (MR-N1…MR-N6, RR-N1, RR-N2, the Habitat-mark persistence follow-up task) are listed in
`OWNER-DECISIONS.md` and stay binding.
