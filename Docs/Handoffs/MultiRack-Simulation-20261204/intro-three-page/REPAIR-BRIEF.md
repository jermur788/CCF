# REPAIR BRIEF — three-page intro startup race (one bounded repair)

| Field | Value |
|---|---|
| Finding source | `INDEPENDENT-REVIEW.md` (review branch `59d436fe…`), determination **BLOCKER** |
| Candidate under repair | `feat/multi-2d-intro-three-page-v1` at `2ae6063c97b13cf340d3e1aac2d0cd5d5c15fc41` |
| Base | `c0fc3484b9adcf0b05f19916143ecce24a6b4b9e` |
| Worktree (sole writer) | `/home/jer/Development/CCF-worktrees/intro-3page` |
| Repair budget | **one** bounded repair, then **one** focused re-review of the repaired area. No other scope. |
| Reviewer | Codex GPT-6.2 Sol `medium` (fresh re-review task, different model family) |
| Coordinator | DeepSeek V4.1 Flash (read-only coordination, ledger) |

## The blocker (reproduced by the coordinator)

`main.js:2381` opens the painted intro before the asynchronous simulator bootstrap. `tutorial/runner.js:743` sets
`ui.openingShown = true` only when a `tutorialAfterRender` call observes `introActive === 'true'`. `runner.js:763`
returns while there is no simulator view. `intro.js:74` clears `introActive` as soon as Begin is clicked.

So if the first simulator render arrives **after** Begin (for example, the initial `api/multi/stand` request is slow),
`ui.openingShown` was never set. `maybeOpenOpening()` then sees a fresh tutorial profile, opens `#tutorial-opening`
and steals focus from `#map-heading`. The settled-load browser gate waits for the first render, so it misses this
event order.

Coordinator reproduction with the real server and headless Chromium, `Fetch.enable` pausing `*api/multi/stand*` at the
request stage:

```text
HELD http://127.0.0.1:45211/s/<cap>/api/multi/stand
BEFORE {"introOpen":false,"dialogs":[],"focus":"map-heading","active":"false"}
AFTER  {"introOpen":false,"dialogs":["tutorial-opening"],"focus":"tutorial-intro-next","tutorialOpen":true,"blank":true}
FAIL legacy tutorial stays closed after delayed boot
FAIL focus is not stolen by the legacy tutorial
```

This breaks packet acceptance A6 ("clean transition into the simulator") and the packet's item 5 intent: the painted
intro is the startup presentation and the older opening must not take over.

## Required fix (minimal)

Make the suppression durable and independent of render order:

1. In `src/Ui/multi/intro/intro.js`, set a persistent marker after `showModal()` succeeds, for example
   `dialog.dataset.introShown = 'true'`. It must survive `begin()` / `close()`; the existing `close` listener may keep
   setting `introActive = 'false'` but must **not** clear `introShown`.
2. In `src/Ui/multi/tutorial/runner.js`, at the top of `maybeOpenOpening()`, suppress when the intro was shown at all,
   not only while it is active:
   ```js
   const intro = document.getElementById('intro-screen');
   if (intro && (intro.dataset.introShown === 'true' || intro.dataset.introActive === 'true')) {
     ui.openingShown = true;
     return;
   }
   ```
   Keep the existing `introActive` clause as a fallback for the settled path. Update the one-line comment.
3. Do **not** change `openIntro()`, the Learn handlers, `INTRO_PAGES`, the lessons, the tutorial opening markup or the
   simulation. The Learn tab must still open the tutorial introduction by explicit click.

Why this is enough: the marker is set synchronously during `initIntro()`, which runs before `initTutorial()` and the
first `reread`. It therefore records "the painted intro was the startup presentation" even if the player dismisses it
before the first render. A JS failure before `showModal()` leaves the marker unset, so the legacy opening still works
as a fallback.

## Required regression test

Add `tests/intro-three-page/run-intro-race.mjs` (plain Node, real server, real Chromium, no npm packages). It must:

1. Start the built Release UI DLL on an OS-assigned loopback port from a scratch dir outside the repo, with the
   committed `p1d-30m-sitka-adult-v1.sitkap1fx.json`, `XDG_DATA_HOME` in the scratch dir and
   `--multi-experiment=ma-1`; kill the server/browser and remove the scratch dir in `finally`.
2. Enable CDP `Fetch` with a request-stage pattern for `*api/multi/stand*`, navigate to `/multi`, wait for the intro
   dialog and wait for the `Fetch.requestPaused` event for the stand request (hold it).
3. Click Next, Next, Begin with real mouse events (or the same visible-selector helper as the main test).
4. Assert before release: intro closed, no `dialog[open]`, focus on `#map-heading` (or inside `#workspace`).
5. Release the held request (`Fetch.disable` or `Fetch.continueRequest`) and wait for the boot render.
6. Assert after release: `#tutorial-opening.open === false`, no `dialog[open]`, and focus is **not**
   `tutorial-intro-next` (it should remain `#map-heading` or be inside `#workspace`).
7. Assert the Learn re-entry still works: open the Learn pane and click the tutorial-intro entry, then assert the
   tutorial dialog opens. This proves the fix suppresses only the automatic takeover, not the explicit Learn path.
8. Print one PASS/FAIL line per assertion and `INTRO-RACE PASS checks=<n>`; exit non-zero on failure.
9. Run at 1280×720; the main gate already covers both viewports.

Do not fold this into the main 137-check gate in a way that hides the delayed sequence. A separate test file is better.

## Re-run gates

```bash
export DOTNET_ROOT=/home/jer/.dotnet
export PATH=/home/jer/.dotnet:/home/jer/.local/share/vite-plus/bin:$PATH
cd /home/jer/Development/CCF-worktrees/intro-3page/Tools/MultiRackSitkaP1Lab

dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
node build/2d-gate/module-graph.mjs
node tests/intro-three-page/check-intro-contract.mjs
node tests/intro-three-page/run-intro-three-page.mjs /tmp/intro-three-page-evidence-repair
node tests/intro-three-page/run-intro-race.mjs /tmp/intro-three-page-evidence-repair
```

All five must PASS. The main browser gate must still be `INTRO-THREE-PAGE PASS … checks=137` and the new race gate must
pass the delayed-boot sequence.

## Scope and deliverables

Allowed: `src/Ui/multi/intro/intro.js`, `src/Ui/multi/tutorial/runner.js`, `tests/intro-three-page/**`, and
`Docs/Handoffs/MultiRack-Simulation-20261204/intro-three-page/**`. Nothing else.

- Add `Docs/Handoffs/MultiRack-Simulation-20261204/intro-three-page/REPAIR-RESULT.md`: the finding, the exact fix,
  the race-test output, all five gate results, and any residual risk. Do not rewrite `BUILDER-RESULT.md`.
- Do **not** modify the OFL licence texts. Their trailing whitespace at line 21 is upstream byte-identical provenance
  and the reviewer marked it MINOR; leave them and note the acceptance.
- Commit the fix + test and the repair result. Every commit carries
  `Executed-By: claudeAgent/claude-sonnet-5-5/high`.
- Do not touch the review branch, `INDEPENDENT-REVIEW.md`, `TASK-PACKET.md`, `REVIEW-BRIEF.md`, `REPAIR-BRIEF.md`,
  `routing-ledger.jsonl`, the coordinator evidence, or any out-of-fence file.
- Do not push, merge, amend history or create a PR. The re-reviewer will push both branches.

## Stop and report if

- the fix requires editing an out-of-fence file;
- the race test cannot hold/release the stand request without changing simulator code;
- a gate fails after one bounded repair attempt;
- you would have to weaken an assertion to make the test pass.

Report the exact command and output rather than widening scope.
