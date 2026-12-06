# REPAIR PACKET — UI Redesign Slice 2 (after independent review)

Candidate under repair: `da172537a1f418ba2e6fb4cf5d7bf51594c56c3c` on `feat/multi-2d-ui-redesign-slice2-v1`.
Independent review: `review/multi-2d-ui-redesign-slice2-v1` commit `991e415dd0590452beacec0354275ac4f87d7762`,
verdict `INTEGRATION DECISION: NEEDS CHANGES`. Read that file in full:
`Docs/Handoffs/MultiRack-Simulation-20261205/ui-redesign-slice2/INDEPENDENT-REVIEW.md`.

Work in the same worktree and branch. Keep the original packet (`TASK-PACKET.md`) and its fence in force.
Do not merge, do not open a PR, do not tag. Do not touch the review worktree or branch.

## Required repairs (all must be addressed in one commit series)

### R1 — BLOCKER: lens allow-list lifetime
`src/Ui/multi/tutorial/runner.js:272`, `:335`, `:985`.
Completing Chapter 1 clears the lens restriction while the same chapter and woodland stay active, so all five lenses
appear and key 5 selects Habitat. Keep the **active chapter's** allow-list in force on its completion screen and for the
completion transition, until the player switches chapter, leaves the guided lesson, or opts into Show all controls.
Cover number keys as well as button rendering. Chapter 2's completion uses the same predicate: fix both.

### R2 — MAJOR: Starting Menu focus containment
`src/Ui/multi/multi.html:1179`, `src/Ui/main.js:848` (as cited). The menu declares itself modal but the covered
workspace stays in the Tab order (Inspect Cell, Work Plan, Advance Year were reachable). Keep keyboard focus and
interactions inside the menu while it covers the woodland, including when returning from a nested dialog
(Settings, Saves, New Woodland, Encyclopedia notice). Restore focus sensibly on close.

### R3 — MAJOR: guided-layout controls
`src/Ui/multi/multi.css:1087`, `:1093`, `src/Ui/multi/main.js:1456`. The old Chapter 1 simplification hides
**Inspect Cell** and **Skip to Review**. Packet §3.2 requires Select Tree + Inspect Cell in the rail (Plant and
Spot Clear only on the Regeneration lens) and Skip to Review in the Advance Year split menu. Restore both in the
guided layout; keep the simplify behaviour for anything not required by the packet.

### R4 — MAJOR: Work Plan and Tree tab polish
- `multi.css:1315`, `:1823`: the Next cue overrides the blue Approve fill with amber (and can override Execute's
  brown). Keep Approve blue and Execute brown; show the cue without replacing either status colour.
- `multi.html:1032`, `:1058`: the batch-prune block precedes marked trees and Quote, pushing both below the fold at
  1280x720. Put marked rows and the live quote first, then the optional batch-prune block; keep the approval foot fixed.
- `panels/inspector.js:129`: species and life state render as one plain string; the packet requires the species as an
  encyclopedia link. Wire it to the existing encyclopedia notice/affordance (Slice 2 does not build the full book).

### R5 — BLOCKER (evidence): stale browser-suite selectors
`tests/tutorial-part1-ui/drive-tutorial-part1.mjs:308` and `:368` still dereference `.topbar` and wait on
`#tutorial-opening`, both retired. Update every updated-suite reference to retired controls (`#tutorial-opening`,
`blank-start-prompt`, old `.topbar`, old start dialog) so the suites describe the candidate. Then run every suite that
can run in this environment and record the exact result.

Environment fact: there is **no Playwright and no Linux Chromium** on this machine (confirmed by the coordinator and the
reviewer). Do not install packages. Do not claim those suites PASS. Report them as NOT TESTED with the reason, and
qualify the same flows with the real-Edge CDP probe instead.

### NIT (do if cheap)
- `tutorial/curriculum.js:143`, `main.js:2097`: the blocked-key announcement still says Show all controls is
  "in the tutorial card"; it now lives in the Lessons List.
- `multi.css:1946`: the Crown radius label ellipsises at both widths; the reference shows it in full.

## Verification for the repair

1. `bash /home/jer/.ccf-orch/scripts/slice2-gates.sh <worktree> repair` — build 0/0, module graph PASS, theme PASS,
   intro contract 0 failures, Chapter 2 suite PASS, diff --check clean.
2. Real Windows Edge at both sizes, with fresh storage:
   - **Complete Chapter 1** (seed the 11 preceding steps in browser-local progress, as the reviewer did, then click the
     real Continue on the final step) and assert the lens bar still shows only Woodland + Trees and keys 3-5 do nothing
     while Chapter 1 remains active; the same check for Chapter 2 completion (Woodland, Trees, Regeneration).
   - **Tab containment**: with the Starting Menu open (fresh and after returning from a nested dialog), press Tab
     repeatedly and assert focus never lands on covered workspace controls; close and confirm focus returns sensibly.
   - **Guided layout**: Inspect Cell rendered in the rail; Skip to Review rendered in the Advance Year menu;
     Plant/Spot Clear only when Regeneration is active.
   - **Work Plan**: Approve computed colour is the blue token, Execute the brown token, with the Next cue visible;
     at 1280x720 the marked rows and Quote are visible before the batch-prune block without scrolling.
   - **Tree tab**: species is a link/button that opens the encyclopedia notice.
   - Re-run the existing flow checks (menu → tutorial → crop tree → competitors → add → work plan → approve →
     execute confirm; approve felled nothing; year stays 0) and the layout geometry (panel 400/320 ±2, rounded,
     gap, no overflow, no console/CSP/404/5xx, one script tag, zero source style= attributes).
3. Refresh the 8 evidence screenshots at both sizes (same names) and add: Chapter 1 completed lens bar, and the
   1280 Work Plan tab showing marked rows + quote.
4. Update `IMPLEMENTATION-HANDOFF.md` with a "Repair after independent review" section: finding → fix → evidence,
   and the NOT TESTED list.
5. Commit (LF, author `CCF Agent <agent@ccf.local>`), push the feature branch, and report the new HEAD SHA.
