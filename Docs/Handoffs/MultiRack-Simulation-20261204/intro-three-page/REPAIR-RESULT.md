# REPAIR RESULT — three-page intro startup race

| Field | Value |
|---|---|
| Branch | `feat/multi-2d-intro-three-page-v1` |
| Repair started from | `f4e04498957f2c8ba0b9723019bb661323ecdd95` (base `c0fc3484b9adcf0b05f19916143ecce24a6b4b9e`) |
| Worktree | `/home/jer/Development/CCF-worktrees/intro-3page` (sole writer) |
| Executed-By | `claudeAgent/claude-sonnet-5-5/high` |
| Not done | no push, no merge, no amend, no PR; review branch, `INDEPENDENT-REVIEW.md`, `TASK-PACKET.md`, `REVIEW-BRIEF.md`, `REPAIR-BRIEF.md`, `BUILDER-RESULT.md`, `routing-ledger.jsonl` and coordinator evidence untouched |

## Finding (reviewer BLOCKER, reproduced by the coordinator, not re-litigated)

`runner.js` only set `ui.openingShown = true` when a `tutorialAfterRender` call *observed* `introActive === 'true'`.
`intro.js` clears `introActive` the moment Begin is pressed. If the first simulator render (`api/multi/stand`) arrived
after Begin, the runner never saw the intro active, so `#tutorial-opening` opened over the blank start and took focus
from `#map-heading`. The settled-load browser gate waits for the first render and could not see that order of events.

## Exact fix

`src/Ui/multi/intro/intro.js` — after `dialog.showModal()` in `initIntro()`:

```js
// Durable record that the painted intro was the startup presentation. Unlike introActive it is never cleared, ...
dialog.dataset.introShown = 'true';
```

It is set once, only after `showModal()` has succeeded, and is never cleared (`begin()` and the `close` listener still
only set `introActive = 'false'`). A JS failure before `showModal()` leaves it unset, so the legacy opening remains a
fallback.

`src/Ui/multi/tutorial/runner.js` — top of `maybeOpenOpening()`:

```js
const intro = document.getElementById('intro-screen');
if (intro && (intro.dataset.introShown === 'true' || intro.dataset.introActive === 'true')) {
  ui.openingShown = true;
  return;
}
```

The `introActive` clause stays as the settled-path fallback; the comment was updated. `openIntro()`, the Learn
handlers, `INTRO_PAGES`, the lessons, the tutorial opening markup and all simulation code are unchanged.

### One change outside the brief's named files but inside its fence (`tests/intro-three-page/**`)

`tests/intro-three-page/check-intro-contract.mjs` hard-coded the *old* text of `maybeOpenOpening()` (the lone
`introActive` form), so it failed once the intended fix landed (`checks=110 failed=1`, only that check). I updated that
one regex to the new form (requires both `introShown` and `introActive`) and added two checks: `intro.js` sets
`introShown` immediately after `showModal()`, and `intro.js` never clears it (exactly one assignment, no `'false'`
write). Net: 110 -> 112 checks, strictly stricter than before.

## Regression test

New `tests/intro-three-page/run-intro-race.mjs`: real Release server (scratch dir outside the repo, committed
`p1d-30m-sitka-adult-v1.sitkap1fx.json`, `--multi-experiment=ma-1`, `XDG_DATA_HOME` in scratch), real headless
Chromium at 1280x720, CDP `Fetch.enable` with a request-stage pattern `*api/multi/stand*`. It holds the stand request,
clicks Next -> Next -> Begin with real mouse events, asserts the pre-release state, releases the request, waits for the
first render (HTTP 200 and the workspace DOM changing), asserts the post-release state, then clicks `#learn-open` and
asserts the tutorial introduction opens. Server and browser are killed and the scratch dir removed in `finally`.

Note: on a fresh blank start the explicit Learn entry is the overlay button `#learn-open`; the side-panel Learn tab
only exists once a woodland is loaded, so the test uses `#learn-open` (the same handler the tab uses).

### Race-test output BEFORE the fix (new test against the pre-fix Release DLL; expected failures)

```text
PASS the api/multi/stand request is held at the request stage (no first render can happen yet)
FAIL intro is open with introActive=true and introShown=true while the stand request is held   (introShown absent pre-fix, expected)
PASS before release: intro is closed and introActive=false
FAIL before release: introShown stays true after Begin (durable marker)                          (expected pre-fix)
PASS before release: no dialog is open
PASS before release: focus is on #map-heading (or inside #workspace)
PASS before release: the stand request is still held (nothing has responded)
PASS after release: the stand request completed with HTTP 200
PASS after release: the first render has arrived (workspace content changed)
FAIL after release: #tutorial-opening is still closed :: {"openDialogs":["tutorial-opening"],"openingOpen":true,"focusId":"tutorial-intro-next",...}
FAIL after release: no dialog is open
FAIL after release: focus is not on tutorial-intro-next
FAIL after release: focus is still #map-heading (or inside #workspace)
```

This reproduces the reviewer's blocker (the older opening opens and takes focus after the delayed first render).
(That pre-fix run was made with an earlier draft of the test whose Learn step clicked the side-panel tab, which is not
visible on a blank start, so it ended with a timeout there; the final test uses `#learn-open`. The pre-fix output above
is abridged to the assertion lines; the four `after release` FAILs are the finding. The pre-fix Learn step was not
re-run with the final test.)

### Race-test output AFTER the fix

```text
PASS the api/multi/stand request is held at the request stage (no first render can happen yet)
PASS intro is open with introActive=true and introShown=true while the stand request is held
PASS before release: intro is closed and introActive=false
PASS before release: introShown stays true after Begin (durable marker)
PASS before release: no dialog is open
PASS before release: focus is on #map-heading (or inside #workspace)
PASS before release: the stand request is still held (nothing has responded)
PASS after release: the stand request completed with HTTP 200
PASS after release: the first render has arrived (workspace content changed)
PASS after release: #tutorial-opening is still closed
PASS after release: no dialog is open
PASS after release: focus is not on tutorial-intro-next
PASS after release: focus is still #map-heading (or inside #workspace)
PASS Learn: the explicit Learn click opens #tutorial-opening
PASS Learn: focus lands on tutorial-intro-next
PASS Learn: the tutorial introduction starts at page 1
PASS server stopped cleanly on SIGINT
INTRO-RACE PASS checks=17
```

## Gate results (run from `Tools/MultiRackSitkaP1Lab`, after the fix, evidence dir `/tmp/intro-three-page-evidence-repair`)

| # | Command | Result |
|---|---|---|
| 1 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | **PASS** — Build succeeded, 0 warnings, 0 errors |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS** — 32 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| 3 | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS** — `INTRO-CONTRACT-SUMMARY checks=112 failed=0` |
| 4 | `node tests/intro-three-page/run-intro-three-page.mjs /tmp/intro-three-page-evidence-repair` | **PASS** — `INTRO-THREE-PAGE PASS viewports=2 pages=3 checks=137` |
| 5 | `node tests/intro-three-page/run-intro-race.mjs /tmp/intro-three-page-evidence-repair` | **PASS** — `INTRO-RACE PASS checks=17` |

## Licence texts

The OFL licence texts were not touched and remain byte-identical to upstream. Their trailing whitespace at line 21 is
accepted upstream provenance (reviewer MINOR).

## Residual risk

- The suppression is keyed on a DOM data attribute set by `initIntro()`. If `initIntro()` returns early (no
  `#intro-screen`, or no `showModal`), nothing is shown and the legacy opening still runs as the fallback; this is the
  intended behaviour, but it is not exercised by the race test.
- The race is reproduced by delaying only `api/multi/stand`. Other orderings (a delayed asset load, a failed stand
  request) are not separately tested. A failed first render never reaches `tutorialAfterRender`, so no takeover occurs.
- A player who reloads the page sees the painted intro again by design (the intro is not persisted), and the
  tutorial's own `progress.opening` choice is untouched, so the Learn route behaves as before.
- Timing waits use fixed pauses (600 ms after Begin, 1200 ms after the render) alongside condition waits; a very slow
  host could in principle let a late takeover appear after the final assertion. Pre-fix the takeover appeared within
  the same window every time.
- `maybeOpenOpening()` now also sets `ui.openingShown = true` on every call after the intro was shown. That flag is
  only read by `maybeOpenOpening()` itself, and `openIntro()` does not consult it, so the Learn path is unaffected
  (verified by the Learn check).
- Not re-verified here: Unity, other viewports in the race test (the main gate covers 1920x1080 and 1280x720), and any
  browser other than the pinned Playwright Chromium.
