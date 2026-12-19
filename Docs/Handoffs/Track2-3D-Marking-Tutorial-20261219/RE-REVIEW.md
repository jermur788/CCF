# Track 2 — Independent Re-Review: Interactive 3D Tree Marking + Scenario 1 Tutorial

- **Reviewer:** Claude Opus 5.5, effort high, fast mode. Fresh thread: I did not write this work or review it before. Same
  model family as the author, under the owner's override.
- **Commit reviewed:** `9607e8ee7cdd317cc5c2c0376b092ea3c360b151` on `docs/track2-3d-marking-tutorial-spec-20261219`. After
  `git fetch origin --prune` it matched `origin/docs/track2-3d-marking-tutorial-spec-20261219`. I reviewed a detached
  checkout of it.
- **Scope:** narrow re-review of the repair round `e60bdb08..9607e8ee` (commits `8d5cafa4`, `b2452612`, `46600a1a`,
  `9c92131e`, `9607e8ee`) against first-review blocker B-1. Inputs were `INDEPENDENT-REVIEW.md` and `REPAIR-HANDOFF.md`.
- **Base:** `300d6796ea990a0dd991292db33662d88b618711` (`origin/integration/2d-sim`). **Unity reference:**
  `2e156ee5284b1648f7b2367db50982796901be38`.
- **Date:** 2026-12-19.

## How I ran the prototype

- **Browser:** headless Microsoft Edge (Chromium), `--headless=new --allow-file-access-from-files`. Each run had its own
  throwaway `--user-data-dir` in a temp folder outside the repository, deleted afterwards, and loaded file URLs. Results came
  from `--dump-dom` and screenshots from `--screenshot`. No server was started and no network was used.
- **Pages:** byte-exact copies, made with `git show`, in a scratch folder outside the repository:
  - `index.html` at `9607e8ee`. The checked-out file differs from this copy only in CRLF line endings (`core.autocrlf=true`).
  - `index.html` at `ce8cf0d6`, the page before the repair.
- **My own harness:** I wrote it for this re-review and it is not committed. It loads the page in an iframe sized to the
  target window. It drives the page through real pointer hits: it finds `document.elementFromPoint` at the centre of a
  control and dispatches the click to *that* element, so a covering overlay would swallow the click. It aims at trees by
  clicking a visible point of the trunk group, and it presses keys through `keydown` on the document. In every state it
  records `hidden` and computed `display` for all five dialogs (`openDlg`, `noDesk`, `briefing`, `welcome`, `pause`).
  - Runs: Flow A and Flow B, each with the window at 1920×1080 (page 1920×1080) and at 1280×720 (page 1280×720). I also ran
    two cross-checks: a 1280×720 window with the 1920 page, and a 1920×1080 window with the 1280 page.
- **Screenshots:** 24 captures, at 1920×1080 and 1280×720 windows, for both flows, in six states each: first load, opening
  dialog, walk after Start Walking, all marks placed, paused, and Management after Return. I looked at the captures myself.
  They are kept outside the repository; no binaries are committed.
- **Not run:** Unity, dotnet, the repository test suites and the desktop launcher. Node.js is not installed. Only Chromium
  was used: no Firefox, no Safari and no headed browser with a physical mouse. `elementFromPoint` hit-testing is the pointer
  evidence.

## Findings

### BLOCKING

None.

### NOTES (not a reason for another round)

- **RR-N1 — Work Plan panel overlaps the return receipt at 1920×1080 too, not only at 1280×720 (cosmetic).**
  `REPAIR-HANDOFF.md` §4 records the overlap only for 1280×720. In Flow A, after Return with six plan rows (two map marks
  plus four walk marks), the open Draft Work Plan panel (`.plan`, `top: 4em; max-height: 80%`) covers the receipt's title and
  first list lines at 1920×1080 as well. Approve, Close and the receipt's Dismiss button stay visible and reachable by the
  pointer.
  *Reproduce:* use Flow A. Walk This Rack in 3D → Start Walking → C on Tree 14, H on Tree 7, X on Tree 19 and on Tree 22 →
  Esc → Return to Management, then look at the lower left.
- **RR-N2 — At 1280×720 in Flow A, the "Nothing was approved" note after Approve is below the fold of the scrollable plan
  panel.** The note is in the DOM, and the harness finds it in `#plan`'s text. With six rows, though, the panel
  (`overflow: auto`) ends at the Approve row, so a player sees no reaction to the click without scrolling the panel. The note
  is visible in Flow B at both sizes, and in Flow A at 1920×1080.
  *Reproduce:* follow the RR-N1 steps with the viewport toggle at 1280×720, then click Approve.
- **RR-N3 — The committed harness returns from the Flow B walk by API, not by pointer.** `smoke-harness.html` calls
  `S.returnToManagement()` directly in Flow B and does no marking in that flow. My harness covered this path instead. In Flow
  B at both sizes it marks four trees, uses the pause card's **Return to Management** button by pointer, and checks the Work
  Plan and Approve.

## Checks and results

### 1. B-1 fixed (used the prototype)

**Fix.** `preview/index.html` now starts its CSS with `[hidden] { display: none !important; }`. It is the only CSS change.

**My harness on `9607e8ee`:**

| Run | Result |
|---|---|
| Flow A, 1920×1080 window / 1920 page | **65 PASS, 0 FAIL**, `ERRORS: none` |
| Flow B, 1920×1080 / 1920 | **66 PASS, 0 FAIL**, `ERRORS: none` |
| Flow A, 1280×720 / 1280 | **65 PASS, 0 FAIL**, `ERRORS: none` |
| Flow B, 1280×720 / 1280 | **66 PASS, 0 FAIL**, `ERRORS: none` |
| Flow A, 1280×720 window / 1920 page | 65 PASS, 0 FAIL |
| Flow B, 1920×1080 window / 1280 page | 66 PASS, 0 FAIL |

**States the harness checked.** In every state, exactly the expected dialogs had `hidden=false` with computed `display:flex`,
and every other dialog had `hidden=true` with `display:none`:

| State | Dialogs drawn | Controls the pointer reached |
|---|---|---|
| First load | none in Flow A; `briefing` only in Flow B | Walk This Rack in 3D (A); Begin Scenario 1 (B) |
| Opening | `openDlg` only | Cancel |
| Welcome | `welcome` only | Start Walking |
| After Start Walking | none | — |
| Esc / F10 pause | `pause` only | — |
| Resume | none | — |
| Management after Return | none | — |

**Core journey, by pointer and keys.** Both flows and both sizes passed every step:

1. In the walk, the pointer aimed at Tree 14 and **C** made it a Crop Tree.
2. **H** made Tree 7 a Habitat Tree.
3. **X on Tree 7 was refused:** the toast "Habitat Trees are protected from felling…" was drawn, the mark was kept and nothing
   new was staged.
4. **X** marked Tree 19 for felling.
5. **Backspace** cleared it.
6. **U** on the now-unmarked tree showed "This tree has no mark to clear."
7. **X** marked Tree 19 again.
8. A **pointer click on the hover bar's [X] Fell key** marked Tree 22.

**Objective card.** It read "Objective · Done", ✓ 1/1, 1/1, 2/2, and "Esc → Return to Management". It stayed inside the
frame and the pointer could reach it.

**Pause card.** **Controls** and **Back** worked. **Resume** closed the card, and **Return to Management** returned to
Management, all by pointer. After Return:

- **Step:** `walk-review` in Flow A, `b-review` in Flow B.
- **Work Plan:** it was open and listed **exactly** the engine's marks, one row per mark, each "staged — awaiting your
  approval".
  - Flow A: Tree 3 Crop and Tree 5 Fell (map marks made before the walk), plus Tree 14 Crop, Tree 7 Habitat, Tree 19 Fell
    "Competitor of Rack 1 · Tree 14 (marked in 3D)" and Tree 22 Fell "Proposed in the 3D view.".
  - Flow B: only the four walk marks.
- **Top bar:** "Work Plan: draft (not approved)".
- **Approve:** the pointer reached it. Clicking it changed no mark, kept "not approved" and showed "Prototype: Approve is
  always your decision… Nothing was approved." So nothing is approved automatically.

**Screenshots** confirm the same. Flow A's first screen shows clean Management with no dialog. Flow B's first screen shows
only the briefing. The opening and welcome screens show a single dialog. After Start Walking, the walk is fully visible with
the blue ring, white triangle and orange slashes, and with no dim layer or empty "Paused" card. The paused state shows only
the pause card. Management after Return shows the staged Work Plan and Approve with no overlay. The only defects seen are
cosmetic, RR-N1 and RR-N2.

**Control: my harness on the old page (`ce8cf0d6`), Flow A.** It fails from the first state, matching B-1:

- On first load, all five dialogs show `hidden=true` with `display:flex`.
- The topmost element over Walk This Rack in 3D is a `DIV` in `#briefing`.
- The walk never opens through the pointer, so every later step fails.

### 2. The repair's extra change (Return and Restart close the walk dialogs) broke nothing

`returnToManagement()` now sets `state.controls = false` and `state.welcome = false`, and sets `hidden` on `#pause` and
`#welcome`. `restart()` also hides `#welcome` and `#pause`. I checked the result in both flows at both sizes:

- **Esc pause still works:** Esc opens the pause card and Esc closes it. F10 opens it. Resume closes it by pointer.
- **Restart from Management:** it resets the state (no marks, no changes). It shows no dialog in Flow A and the briefing only
  in Flow B.
- **A second walk after Restart:** it shows the welcome card only, with no stale pause card. Enter dismisses the welcome, and
  Esc opens and closes the pause.
- **Restart while paused inside a walk:** Management comes back with the walk screen `display:none`. The next walk again
  shows the welcome card only and is not paused.

### 3. The harness claim holds

I copied the committed `smoke-harness.html` (from `9607e8ee`) into two scratch folders outside the repository. One held
`index.html` from `ce8cf0d6`, the other `index.html` from `9607e8ee`:

| Harness | Page | Result |
|---|---|---|
| committed harness | old page `ce8cf0d6` | **32 PASS, 27 FAIL**, `ERRORS: none`. Failures are the dialog checks and the mouse checks (the topmost element is in `#briefing` or `#pause`), as the handoff says |
| committed harness | `9607e8ee` copy | **59 PASS, 0 FAIL**, `ERRORS: none` |
| committed harness, run in place in the checkout | `9607e8ee` | **59 PASS, 0 FAIL**, `ERRORS: none` |

### 4. Spec wording edits in 02 and 04 are accurate

I checked them with `git show 300d6796:` and `git show 2e156ee5:`.

**The page can read `rack-snapshot` with no walk or lease.**

- `MultiApi.UnityBridge.cs:47` registers `api/unity-bridge/rack-snapshot` as a plain `GET`.
- `:40-45` wrap only POST routes, and `POST` handlers on GET routes, in `GuardWriterAsync`.
- `RackSnapshotAsync` (`:159`) checks only the query (`rack`, optional `bufferM`). It reads under `multiHost.SyncLock` and
  checks no lease, walk or desktop state.
- `AddUnityBridgeRoutes()` is called unconditionally at the end of `AddMultiAreaRoutes()` (`MultiRoutes.cs:304`), which the
  `PlayerApi` constructor calls (`PlayerApi.cs:110`).
- The page reaches the route with the same capability prefix and the same origin, as `walk.js:46` already does with
  `new URL('api/unity-bridge/', location.href)`.

So "No walk, lease or desktop app is needed" is accurate.

**`rivalsOf` is described correctly as new.** At `300d6796`, `rack-snapshot` does not emit `rivalsOf`. Spec 02 introduces it as
contract-2 field RD-1 for Lane A to add, which the new sentence assumes; it does not claim the field exists today.

**`Walk.cs` exists.** `Assets/ForestPrototype/UI/StandaloneSessionMenu.Walk.cs` (with its `.meta`) exists at `2e156ee5`, and
`PauseCard()` is at `:206`.

**Lanes still do not overlap.**

- `Walk.cs` appears only in Lane C's fence. Lanes A and D forbid it (A forbids `Assets/**`; D forbids all `*.cs`), and Lane B
  forbids the other lanes' files.
- The disjointness matrix row "`Assets/ForestPrototype/Bridge/**`, listed UI/input files" covers it as C-only.
- Lane D's new wording keeps "D does not compute competition" and leaves `MultiRoutes.cs` forbidden.

### 5. Fence and privacy

| Check | Result |
|---|---|
| `git diff --name-only 300d6796ea990a0dd991292db33662d88b618711 9607e8ee` | 10 files, all under `specs/interactive-3d-marking-tutorial-v1/**` or `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261219/**` ✓ |
| Privacy grep of every added line `300d6796..9607e8ee` (home and temp paths, scratch and worktree names, e-mail patterns, GitHub URLs, account and person names, `localhost:` ports) | No hits ✓ |
| The 5 repair commit messages (`e60bdb08..9607e8ee`) | Author and committer `CCF Agent <agent@ccf.invalid>`; bodies are technical; trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` only ✓ |
| External references in `index.html` (`http`, `src=`, `href=`, `@import`, `url(`, `fetch(`, `XMLHttpRequest`, `WebSocket`, `<link`) | Only the SVG namespace string and internal `url(#…)` paint references ✓ |
| Script errors in Edge across all runs | None ✓ |

## Summary

B-1 is fixed. All five dialogs now hide whenever they carry `hidden`, and in every state the pointer reaches the controls a
player must click. This holds in both flows, at 1920×1080 and 1280×720, by computed style, by `elementFromPoint` hit-testing
with clicks routed through the hit element, and on screen. The core journey works end to end:

- open the walk;
- mark with C, H, X, Backspace, U and the hover bar;
- see the Habitat refusal;
- see the objective card;
- Return to Management;
- see the exact staged Work Plan, with Approve reachable and nothing approved.

The repairer's extra Return/Restart change causes no regression. The committed harness fails on the old page and passes on
the new one, as claimed. The spec 02/04 edits match the code at `300d6796` and `2e156ee5`. The fence and privacy checks are
clean. The three notes are cosmetic or about test coverage.

INTEGRATION DECISION: APPROVE
