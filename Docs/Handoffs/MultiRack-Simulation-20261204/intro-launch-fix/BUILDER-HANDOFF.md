# Builder handoff — CCF Multi 2D intro/launch fix, Page 2 arrow removal, single-page Learn entry

```text
IMPLEMENTATION HANDOFF
Task:            CCF Multi 2D — intro/launch fix (Fix 1), Page 2 loop arrow removal (Fix 2), single-page Learn entry (Fix 3)
Worker:          Claude Opus 5.5 (single writable builder)
Role:            Primary
Branch:          feat/multi-2d-intro-launch-fix-v1
Base:            origin/integration/2d-sim 9ece9c519ce26366177fac5e228fdc935ee5b018
Context commit:  9d69b0eaee81f1d222ff6c139ecb2ab885afde1d (latest canonical-context commit reachable from the base)
HEAD (code):     a57856f743e3a4994f7dc09dde8c081fc99e9377 (review repair 1; reviewed candidate code was 757efc99).
                 Product code is unchanged since then. Review repairs 2 and 3 are test-only: each changes only
                 drive-tutorial-polish.mjs and these two documents (repair 3: one commit after 43a817f8)
Review:          INDEPENDENT-REVIEW.md (review/multi-2d-intro-launch-fix-v1 @ 176138fc): NEEDS CHANGES, 2 findings,
                 both addressed below under "Review repair 1".
                 INDEPENDENT-REVIEW-R2.md: R1 and R2 resolved, NEEDS CHANGES on one new Medium finding (lost in-time G5
                 case), addressed below under "Review repair 2".
                 INDEPENDENT-REVIEW-R3.md: NEEDS CHANGES, one Medium (G5 discarded load 2's start-up audit) and
                 one Low (duplicate-create window could start before the starter), addressed under "Review repair 3"
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261204/intro-launch-fix/BUILDER-HANDOFF.md (+ EVIDENCE.md)
EXTERNAL EVIDENCE ARCHIVE: /home/jer/Development/CCF-IntroLaunchFix-Evidence-20261205 (outside the repository)
origin/main:     bdeb6a324acaf4129c10fb0846faac8b64974360, untouched. No merge, PR, tag or force push.
```

## Root cause, in plain English

### (i) The error pop-up right after the opening introduction

- **Not reproduced in a real browser at the base.** I tried in headless Edge 158 at six viewports and in one headed (visible)
  Edge window, with both Debug and Release builds. I covered a fresh profile, saved returning-player progress, Begin pressed before the first
  render, a page reload in the same session, a 15 s held start-up read and a 6 s slow starter create. Every
  run showed zero exceptions, zero console errors and an empty alert strip after Begin. New, Saves and Learn all responded.
  The owner's browser storage is per origin and the port changes on every launch, so each real launch starts with a fresh
  profile. That makes the clean-profile run the representative case.
- **The only error that appears at that exact moment is in the test harness, not the product.** The DOM stand-in in
  `tests/ui-smoke-multiarea.sh` had no `Element.dataset`. So `intro/intro.js:100` (`dialog.dataset.introActive = 'true'`)
  threw `TypeError: Cannot set properties of undefined (setting 'introActive')` inside `initIntro()`. That stopped
  `main.js` at line 2381 before its first read. This is baseline failure J99. I fixed it by adding a faithful `dataset` to
  `FakeElement` (camelCase ⇄ `data-*` over the existing attribute map; `document.documentElement` included, so
  `store.js` now applies the theme in the stand-in too). No assertion was changed, skipped, reordered or removed.
- If the owner sees the pop-up again on this branch, its exact text or a screenshot is needed. Nothing in the product code
  at the base produced it under any condition I could create.

### (ii) The frozen/blank screen after Learn → Start Guided Tutorial

- **Product defect found and fixed.** `tutorial/runner.js` `createStarterQuietly()` began with
  `if (!starter || !state.view || state.busy || state.batch || state.queueRunning) return;`. The painted introduction and
  Learn's start dialog both work before the page's own start-up read (`GET api/multi/stand`/`view`) has answered. If the
  player chose **Start Guided Tutorial** during that read:
  - the dialog closed and nothing was sent;
  - the map stayed blank, with an empty Learn pane and no loading note, while the read was in flight;
  - afterwards the map was still blank, with only a Step 1 card offering "Create the starter woodland".

  I reproduced this in Edge by holding the first `api/multi/stand` with CDP Fetch (`out-bs-slowboot`: 0 crowns, blank
  start, retry button). The fix waits (at most 30 s) until the page has a woodland read and no other command is
  running. It keeps a starter woodland that is already open, then posts `api/multi/woodland/new` exactly once.
  Re-run: 252 crowns at Step 1 (`observe`), 2 racks, seed 20261130, no retry, no New Woodland dialog.
  A mutant with the old guard put back fails the new gate G5.
- **Correction (review Finding 1).** This handoff first said the loading note appears during that wait. At 757efc99 it did
  **not**. The note was drawn only inside the step card, and the step card needs `state.view`. During the wait the player
  saw what the base showed: a blank canvas, an empty Learn pane and the generic start prompt (`edge/out-f1-slowboot/06-guided-1s.png`).
  If the wait ran out it also ended silently, and a later read produced no POST. Review repair 1 below fixes both.
  The next bullet describes what is visible now.
- **What the player sees now (a57856f7).** As soon as Start Guided Tutorial is chosen before the page is idle, the
  tutorial dock over the canvas shows the lesson title and "Setting up the tutorial woodland…" (`role="status"`). If the
  start-up read is still missing after 30 s, the same dock shows "The page was still loading, so the tutorial woodland was not
  created. Choose “Create the starter woodland” to try again; it is created as soon as the page is ready." (`role="alert"`)
  with a **Create the starter woodland** button. That button starts the same wait again and posts exactly once when the
  page is idle. Once the read arrives, the normal Step 1 card shows the same note and button. A read that arrives after
  the 30 s wait does **not** create the woodland on its own; the player is told and chooses. The generic blank-start
  prompt and the empty Learn pane on the right are still shown behind the dock while there is no read. They are unchanged.
- **Not proven to be the owner's exact trigger.** On this host the start-up read answers in well under a second, so a
  player normally reads three intro pages long after it finishes. The defect matches the reported symptom (blank map,
  nothing happens), but whether the owner's start-up read was slow is unverified. I found no stuck busy-lock, unhandled
  rejection or broken starter wiring otherwise. Normal-speed starts loaded the starter woodland at Step 1 at the base too.

## The two baseline ui-smoke failures

Baseline at 9ece9c51 (unmodified, Debug build): **298 passed, 2 failed** (300 assertions run).

| Baseline failure | Disposition |
|---|---|
| **J99**: `TypeError … setting 'introActive'` at `intro/intro.js:100`, from `initIntro` ← `main.js:2381` | **Resolved.** The cause was the stand-in's missing `dataset` (above). Fixing it lets the page witness run on. That exposes three J failures that already existed underneath, which the crash had hidden. They are not caused by this branch: the harness fix alone on base product code gives the same three. **J01** times out waiting for the first view: since blank start (56e05607) nothing is drawn until a woodland is chosen. **J02** start-up request order: the painted intro (21dd745e) fetches its paintings and fonts first, and the stand-in also sees `inspection/current`. **J99** (new text) reads `byId('area-switch')`, which the full-screen layout (7309c0ab) removed. I left all three alone. Repairing them means changing what the witness asserts, which the packet forbids. |
| **M09**: "all 21 required inline SVG `<defs>` IDs" | **Unrelated, unchanged.** `#ccf-log` was deliberately removed in 526a7196 (Lane E repair 1, F-006: "legacy #ccf-log symbol removed"), but M09's ID list still names it. Every other ID is present. |

Final at HEAD 757efc99: **298 passed, 4 failed** (M09, J01, J02, J99 `area-switch`; 302 assertions run). The smoke is
**not green**, so trunk gate G2 fails, as it already did at the base.

## Fix 2 and Fix 3 confirmations

- **Fix 2:** I deleted the page 2 `<svg class="over">` block (the dashed `<path>` and the `<polygon>` arrow head) from `multi.html`. A grep
  showed the overlay was the only user of `.pv .over`, so I removed that rule from `intro/intro.css`. Edge at 1920x1080 and 1280x720: page 2
  has 0 svg, 0 path, 0 polygon, its painting loads (naturalWidth 2560), and the five steps and Back/Next are unchanged. Paintings, fonts, pages 1 and 3,
  and all live text and navigation are untouched (static contract 120/120). `multi.html` keeps no BOM, no CR and no trailing LF.
- **Fix 3:** Learn opens `#tutorial-opening` directly on "How would you like to start?" with exactly Start Guided Tutorial,
  Just Show Me the Controls and Explore on My Own. Focus is on the first choice, and there is no page counter, Back or Next. I removed the two legacy pages,
  `INTRO_PAGES`, the pager strings and the illustration loader from `tutorial/curriculum.js`/`runner.js`. The dialog
  uses its own `multi.html` elements again at the default 32rem width. The startup suppression under the painted intro
  (`maybeOpenOpening`, `introShown`/`introActive`) is unchanged. I relabelled the Learn-menu link from "Read the introduction"
  to "Choose how to start", because it now opens the choice. The legacy `multi/tutorial/assets/intro/page-1..3.png` files and their
  routes and csproj entries are **left in place** (assets are never deleted unasked). They are now unused, which is a possible follow-up.

## Review repair 1 (commit a57856f7)

### Finding 1 (High): the wait was invisible and the deadline was silent

- `tutorial/runner.js`: new `renderStarterWait()`. While `state.view` is missing and a starter wait is pending or has
  expired, it draws a small card straight into `#learn-step` and calls `hooks.syncTutorialDock()`, which shows the dock
  over the blank canvas. It uses only existing classes (`tutorial-step`, `tutorial-step-prompt`, `eyebrow`, `actions`)
  and no new CSS. The headline uses `tutorial-step-prompt`, so a dock the player minimised still shows it in the dock bar.
  `createStarterQuietly()` now draws that state at once, waits inside `try/finally` (so the loading flag can never stick),
  and records `ui.starterWaitExpired` when the 30 s run out. The step card repeats the wait note above its starter button
  once the read arrives, and the flag is part of the render key. Any new attempt clears it.
- `store.js` (+1 line: a `syncTutorialDock` slot in the sealed `hooks`) and `main.js` (+1 line: `hooks.syncTutorialDock = syncTutorialDock`).
  These are needed because `renderAll` returns before `syncTutorialDock` while there is no read. Without the hook, the dock
  would stay `data-tutorial-active="false"` (hidden) or the runner would have to edit main.js's dock state itself.
- `tutorial/curriculum.js` (+1 string `CHROME.starterWaitExpired`).
- No double create: a second call while waiting returns (`ui.starterLoading`). The recovery button exists only after the
  wait expired, and it re-enters the same single wait. The POST path is unchanged.
- **Test route: the real 30 s deadline, no test seam.** The page has no fetch timeout of its own and CDP Fetch holds a paused
  request indefinitely, so G5 simply holds the first `api/multi/stand` for about 32 s. This costs about 35 s per viewport.
  `check-intro-contract.mjs` now asserts `const STARTER_WAIT_MS = 30000;`, exactly one assignment, and that the deadline
  uses it (so no override seam can creep in), plus six structural checks on the new code (127 checks total).

### Finding 2 (Low): G0 could pass with an undecoded painting

- `dismissIntro()` keeps the decode wait's result (`decoded`) instead of swallowing its timeout. The page 2 probe also
  reports `complete` and `naturalWidth x naturalHeight`. G0 now also requires `decoded && complete && natural === 2560x1440`.
  The box/visibility, svg/path/polygon/.over and five-step checks are unchanged.

### New and changed assertions (drive-tutorial-polish.mjs)

- **G0** adds: `page2.decoded`, `page2.artComplete`, `page2.artNatural === '2560x1440'`.
- **G5 pending** (1.5 s after the click, read held): no view; choice dialog closed; dock `data-tutorial-active="true"`;
  card `data-tutorial-starter-wait="pending"`; loading note shown AND top element at its centre, text exactly
  "Setting up the tutorial woodland…", `role="status"`; no wait note; no retry button; **0** woodland/new POSTs.
- **G5 timeout** (read still held): wait note appears **≥ 30000 ms** after the click; still no view; card `expired`;
  note shown, starts with "The page was still loading, so the tutorial woodland was not created.", `role="alert"`;
  loading note gone; "Create the starter woodland" shown, top element and enabled; New Woodland dialog closed; **0** POSTs.
- **G5 recovery** (a real click on that button, read still held): card back to `pending`, loading note shown and top, no
  note, no button, **0** POSTs.
- **G5 success** (release): starter drawn within 60 s (`settled`); **exactly 1** POST, still 1 after a further 2 s;
  Step `observe`, crowns > 0, 2 racks, seed 20261130, no retry, no transport note, no wait note, no New Woodland dialog;
  in-page loading-note frames > 0.
- **Kept unchanged:** held reads = 1; no view and dialog closed at the choice; 0 POSTs while held; exactly 1 POST overall;
  step/crowns/racks/seed/retry/dialog; 0 visible Woodland Builder frames; page 2 svg = 0; 0 errors/CSP/404/5xx.

### Mutation checks (outside the repository, nothing committed)

- **G5 vs the reviewed runner.js (757efc99)**, swapped in temporarily, Debug rebuilt, 1280x720. **G5 FAIL**: dock inactive,
  no card, 0 loading-note frames, no timeout note, no recovery button, **0 POSTs after release**, starter never drawn,
  and a retry button only once the read arrived. That is exactly the reviewer's finding. The repaired runner.js was restored
  (sha256 checked) and Debug rebuilt.
- **G0 with a page 2 loader that never assigns a source** (an injected `HTMLImageElement.src` setter that ignores
  `img[data-intro-art="2"]`, no network error). The **old** driver (b0741329) **PASSES** G0. The **new** driver **FAILS** G0
  with `decoded=false, natural=0x0`. Note that `complete` is `true` for an image with no source, so the natural-size check is
  the one that catches it.

## Review repair 2 (test-only; round-2 Medium finding)

The round-2 review confirmed R1 and R2 resolved. It then found that the repaired G5 only proved the timeout + retry path.
A mutant that ignores a successful first wait would still pass. Only `tests/tutorial-playtest-polish/drive-tutorial-polish.mjs`
changed. No product file changed. G5 now has two sub-cases in `--phase slowboot`, in this order:

> **Correction (review repair 3).** This section first said that no assertion was removed, relaxed or skipped, and that
> sub-case 2 kept every earlier G5 assertion unchanged. That was wrong. Repair 2 weakened two checks without saying so:
> (1) **the start-up audit.** The earlier driver kept every browser error from before the first navigation to the end of
> G5. Repair 2 took the audit out of the auditor and threw it away twice: after the reset POST, and again after load 2's
> introduction opened. A start-up exception, CSP violation or 404 in either window could go unreported while G5 still
> passed. The round-3 reviewer showed this with a probe. (2) **the duplicate-create window.** The recovery wait accepted
> any crowns and any step card. After release it could match the reset woodland (seed 20261131) before the starter was
> drawn, so the two-second "no second POST" wait could start early and cover less than two seconds of the starter.
> Both are restored, and made stricter, in **Review repair 3** below.

- **Sub-case 1, in-time release (restored), page load 1 on the fresh session.** The read is held, Guided is chosen, and
  the pending checks run unchanged. The read is then released about 2 s after the click, and nothing else is clicked.
  Required:
  - the starter drawn **before the 30 s deadline**;
  - **exactly 1** woodland/new POST, still 1 after another 2 s;
  - **0** sampled frames with a `#tutorial-create-starter` retry button or a wait note (two new per-frame counters in the
    existing start probe);
  - the loading note gone;
  - Step `observe`, crowns > 0, 2 racks, seed 20261130;
  - no retry, no transport note and no visible New Woodland dialog;
  - page 2 `svg=0`;
  - 0 errors, CSP violations and 404/5xx responses.
- **Between the sub-cases.** A start-up read that returns the starter makes the tutorial keep it and post nothing. So the
  page itself (same origin, its own fence) replaces the starter with the same recipe under seed 20261131. It then clears the
  browser-local tutorial progress so Learn offers the start choice again, and goes to `about:blank`. The hold is then
  re-armed with the POST counter at 0, and the page navigates again. The gate requires the reset itself to succeed
  (HTTP 200, seed 20261131, progress cleared). *As committed in repair 2, the setup POST's audit entries and load 2's
  start-up entries were discarded; see the correction above.*
- **Sub-case 2, timeout + recovery, page load 2.** Held reads = 1, pending, expiry at ≥ 30000 ms with a usable retry and
  0 POSTs, retry with the read held (pending again, 0 POSTs), then release, exactly 1 create and Step 1. *Not all
  unchanged, as first claimed: its audit lost load 2's start-up window, and its duplicate-create wait could start before
  the starter was drawn. See the correction above.*
- **Mutation (outside the repo, nothing committed).** In the mutant, the retry button sets a flag, and `if (!ready) return;`
  becomes `if (!ready || !ui.mutantRetry) return;`. That breaks the automatic create after an in-time read but leaves the
  retry path working. At 1280x720, **sub-case 1 FAILS**: 0 POSTs, never drawn, retry button on 1295 frames. **Sub-case 2
  still passes**: 1 POST after the retry. That is exactly the reviewer's mutant shape. The real `runner.js` was restored,
  and its sha256 (7573e3da…4cbe) matches both the saved copy and HEAD's blob. Debug was rebuilt before the remaining runs.
- The slowboot phase now takes about 45 s per viewport, up from about 35 s.

## Review repair 3 (test-only; round-3 Medium and Low findings)

The round-3 review found that repair 2 had weakened two G5 checks, and that this handoff and EVIDENCE.md overstated what was
kept (see the correction in "Review repair 2" above). Only `tests/tutorial-playtest-polish/drive-tutorial-polish.mjs`
changed in this repair. No product file changed. No other assertion was removed or relaxed. Every change is additive or
restores a stricter check.

**What was weakened in repair 2, and what is now restored**

| Check | Before repair 2 (a57856f7) | Repair 2 (43a817f8) | Repair 3 (now) |
|---|---|---|---|
| G5 start-up audit | one audit from before navigation to the end of G5, all asserted | entries **discarded** after the reset POST and again after load 2's intro opened; load 2's start-up errors never checked | **cumulative**: nothing is ever removed from the auditor; load 1, between and load 2 are reported by attribution only; the whole run must be empty |
| What the audit counts | console errors, exceptions, CSP, 404/5xx, failed loads | same | same **plus**, for slowboot only, every other HTTP 4xx and the 400/409 network console lines that the shared auditor skips (stricter) |
| Duplicate-create window | wait for "any crowns + step card + not busy", then sleep 2 s | same predicate, which the reset woodland (seed 20261131) could satisfy before the starter was drawn, so the window could be short | the clock starts only when the **lesson's starter itself** is observed (store seed 20261130, 2 racks, visible crowns, step card, not busy); the POST count is sampled every 100 ms for a full **>= 2000 ms** from that moment and must be exactly 1 at every sample, first and last; applied to both sub-cases |

**F1 (Medium), the cumulative audit.** `takeAudit()` (which spliced the arrays empty) is gone. `auditMark()` records the
current lengths, and `auditSince()` returns a slice without removing anything. G5 keeps the old per-sub-case checks,
including load 1's clean audit, and adds `auditClean(allAudit)` over everything collected since before the first
navigation. The gate line prints each window and the cumulative totals.

**F2 (Low), the full window after the starter.** `starterThenNoSecondCreate()` replaces the loose wait plus `sleep(2000)`
in both sub-cases. It fails the gate if the starter is never observed, if the window is shorter than 2000 ms, or if any
sample is not 1. The existing final `held.woodlandPosts === 1` checks stay as they were.

**Mutations (outside the repo, nothing committed; driver copies only, the real driver's sha256 00b19500…2b9f was
unchanged before and after).**

- **(i) F1, start-up errors on load 2.** An injected document-start script on the second page load only produces a
  `console.error`, an uncaught exception, an inline-style CSP violation and a 404 for a missing asset. On the **round-3
  driver (43a817f8)** G5 still **PASSES** at 1280x720, with a final audit of 0/0/0, because those entries were discarded.
  On the **repaired driver** G5 **FAILS**: load 2 audit errors=3 (the console error, the exception and the 404 console
  line), CSP=1, 404/5xx=1, so the cumulative audit is not empty and the gate reads `-> NO`. Load 1 and between stay clean
  and sub-case 1 is `ok`.
- **(ii) F2, a second create inside the window.** A second `woodland/new` POST is fired from the page 1531 ms after the
  starter was observed in sub-case 2. G5 **FAILS** at 1280x720 on the window check (`window 2075 ms … min/max over 20
  samples=1/2 (want 1/1) -> NO`). The final count of 2 also fails, and the extra 400 response trips the new 4xx audit.
  Sub-case 1's window stays `ok` (2074 ms, 1/1).

**Real runs (Edge 158, Windows node, fresh WSL Debug server per viewport and phase).** Slowboot **PASS at both
viewports**: sub-case 1 released at 2124/2071 ms, starter observed at 3288/3138 ms with no further click, window
2073/2058 ms at 1/1. Sub-case 2 expired at 30092/30134 ms, retry with 0 POSTs, window 2070/2085 ms at 1/1, final POSTs 1.
The cumulative audit is 0 in all five categories at both viewports. Main and recovery match the previous results: G0, G1,
G2, G4 and G6 PASS, and G3 FAILS (the known lesson-copy drift).

## Files changed (12, all under `Tools/MultiRackSitkaP1Lab/`)

- `src/Ui/multi/multi.html` (Fix 2), `src/Ui/multi/intro/intro.css` (Fix 2)
- `src/Ui/multi/tutorial/curriculum.js` (Fix 3; +1 string in repair 1), `src/Ui/multi/tutorial/runner.js` (Fix 3 + Fix 1 + repair 1)
- `src/Ui/multi/main.js`, `src/Ui/multi/store.js` (repair 1 only: one line each, the `syncTutorialDock` hook)
- `tests/ui-smoke-multiarea.sh` (stand-in `dataset`)
- `tests/intro-three-page/check-intro-contract.mjs`, `run-intro-three-page.mjs`, `run-intro-race.mjs`
- `tests/tutorial-playtest-polish/drive-tutorial-polish.mjs`, `run-tutorial-polish.sh`
- No forbidden path touched: no `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/`, `src/Core/`, `src/Ui/wwwroot/` or
  `map/view25d/` changes. No package, dependency, LFS, `.meta` or serialized Unity file. All file modes match HEAD.

Commits: `8f89a5da` (Fix 2 + Fix 3 + tests), `757efc99` (Fix 1 + harness + tests), `b0741329` (docs), `a57856f7`
(review repair 1: code + tests), then the docs commit(s) that update this file. All pushed to
`origin/feat/multi-2d-intro-launch-fix-v1` with plain (non-force) pushes.

## Gate table after review repair 3 (product code a57856f7 + repaired driver; raw output in EVIDENCE.md §11)

| # | Gate | Result |
|---|---|---|
| 1 | Driver `--phase slowboot`, Windows Edge 158, 1920x1080 and 1280x720 | **PASS at both**: (a) pending with 0 POSTs; (b) in-time release creates the starter from the first click (observed 3288/3138 ms), full window 2073/2058 ms at 1/1; (c) timeout at 30092/30134 ms, retry, one create, full window 2070/2085 ms at 1/1; cumulative audit 0 errors / 0 CSP / 0 404-5xx / 0 other 4xx / 0 400-409 lines |
| 1 | Mutation (i): start-up error, exception, CSP, 404 on load 2 | round-3 driver **PASSES** (defect shown); repaired driver **FAILS** (cumulative errors=3, CSP=1, 404/5xx=1) |
| 1 | Mutation (ii): second POST 1531 ms into the window | repaired driver **FAILS** (window min/max 1/2) |
| 2 | Driver `--phase main` and `--phase recovery`, both viewports | **unchanged**: G0, G1, G2, G4, G6 PASS; **G3 FAIL at both** (pre-existing lesson-copy drift, not fixed) |
| 3 | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS**: checks=127 failed=0 |
| 4 | `node tests/tutorial-planting/chapter2.test.mjs` | **PASS**: 40 assertions |
| 5 | `NODE=$(command -v node) bash tests/ui-smoke-multiarea.sh <ev>` | **FAIL, unchanged**: 298 passed, 4 failed (M09, J01, J02, J99) |
| 6 | `git diff --check`; fence; strays | **PASS**: clean; only the driver and these two documents changed; no process of mine left running |

No build was needed for this test-only repair. Debug was rebuilt (0 warnings, 0 errors) before the browser runs. The trunk
gate was not re-run.

## Gate table after review repair 2 (product code a57856f7 + repaired driver; raw output in EVIDENCE.md §10)

| # | Gate | Result |
|---|---|---|
| 1 | `dotnet build … SitkaP1.Ui.csproj -c Release` (Debug for the browser runs) | **PASS**: 0 Warning(s), 0 Error(s) |
| 2 | Driver `--phase slowboot`, Windows Edge 158, 1920x1080 and 1280x720 | **PASS at both**. Sub-case 1: released at 2165/2058 ms, drawn at 3026/2892 ms with no further click, exactly 1 POST, 0 retry/wait-note frames, Step `observe`, 252 crowns, seed 20261130. Reset ok. Sub-case 2: expiry at 30201/30140 ms, retry with 0 POSTs, then exactly 1 create and Step 1. 0 errors |
| 2 | Mutation (auto-create after an in-time read broken, retry kept) | **G5 FAILS** in sub-case 1 (0 POSTs, retry shown); sub-case 2 still passes on the mutant |
| 3 | Driver `--phase main` and `--phase recovery`, both viewports | **G0, G1, G2, G4, G6 PASS**; **G3 FAIL at both**, the known pre-existing lesson-copy drift (not fixed, as instructed) |
| 4 | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS**: checks=127 failed=0 |
| 5 | `node tests/tutorial-planting/chapter2.test.mjs` | **PASS**: 40 assertions |
| 6 | `NODE=$(command -v node) bash tests/ui-smoke-multiarea.sh <ev>` | **FAIL, unchanged**: 298 passed, 4 failed (M09, J01, J02, J99) |
| 7 | `git diff --check`; fence; strays | **PASS**: clean; only the driver and these two documents changed; no process of mine left running |

The trunk gate (`build/2d-gate.sh`) was not re-run for this test-only repair. It stopped at G2 on the smoke before (§9),
and the smoke counts are unchanged.

## Gate table after review repair 1 (code HEAD a57856f7; raw output in EVIDENCE.md §9)

| # | Gate | Result |
|---|---|---|
| 1 | `dotnet build … SitkaP1.Ui.csproj -c Release` (and `-c Debug` for the browser runs) | **PASS**: 0 Warning(s), 0 Error(s) for both |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS**: 32 modules, acyclic, all reachable, 1 module script tag |
| 3 | Tutorial-polish driver, Windows Edge 158, `--phase slowboot`, 1920x1080 and 1280x720 | **PASS at both**: G5 pending / timeout (30166 ms and 30138 ms after the click) / recovery / exactly 1 POST, Step `observe`, 252 crowns, 2 racks, seed 20261130, 0 errors |
| 3 | Same driver, `--phase main` and `--phase recovery`, both viewports (re-run) | **G0 PASS** (decoded, 2560x1440), **G1, G2, G4, G6 PASS**, **G3 FAIL at both** (pre-existing copy drift, unchanged; see the earlier table) |
| 3 | Mutations (outside the repo) | new G5 **FAILS** on the reviewed runner.js; new G0 **FAILS** on a never-assigned painting (the old G0 passes it) |
| 4 | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS**: checks=127 failed=0 (120 before plus 7 new, including the 30000 default) |
| 5 | `node tests/tutorial-planting/chapter2.test.mjs` | **PASS**: 40 tutorial-planting assertions |
| 6 | `NODE=$(command -v node) bash tests/ui-smoke-multiarea.sh <ev>` | **FAIL, unchanged**: 298 passed, 4 failed (M09, J01, J02, J99), the same four as at 757efc99 |
| 7 | `bash build/2d-gate.sh --p0ref-dir …/p0ref-seed --browser <ev>` | **FAIL (exit 1), same as at 757efc99**: on the clean tree at a8a2c9f4, G0 PASS, G1 PASS (P0 pre-seeded and verified 9a99f781…), G2 FAIL (Core.Tests 404/404 PASS, Phase1.Save.Tests 104/104 PASS, ui-smoke 298/4 as row 6), G3–G7 and B NOT RUN, network isolation proven. The first run (exit 2, REFUSED at G0 "working tree is dirty") was **my error**: I edited this file while it ran |
| 8 | `git diff --check`; `git status`; strays | **PASS**: clean; only fenced paths changed; no process of mine left running |

## Gate table at the reviewed candidate 757efc99 (kept for the record)

| # | Gate | Command | Result |
|---|---|---|---|
| 1 | Release build | `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — 0 Warning(s), 0 Error(s) |
| 2 | Module graph | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs <out.json>` | **PASS** — 32 modules, acyclic, all reachable |
| 3 | ui-smoke-multiarea | `NODE=$(command -v node) bash tests/ui-smoke-multiarea.sh <ev>` | **FAIL** — 298 passed, 4 failed (M09, J01, J02, J99 area-switch). Both baseline failures explained above: J99 TypeError resolved, M09 unrelated. |
| 4a | Intro static contract | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS** — checks=120 failed=0 |
| 4b | Intro three-page browser runner | `node tests/intro-three-page/run-intro-three-page.mjs <ev>` | **NOT RUN (prerequisite missing)** — 6 route checks passed, then "Timeout waiting for Chromium CDP": there is no Linux Chromium on this host |
| 4c | Intro race browser runner | `node tests/intro-three-page/run-intro-race.mjs <ev>` | **NOT RUN (prerequisite missing)** — same: no Linux Chromium |
| 4d | Tutorial-polish Linux runner | `bash tests/tutorial-playtest-polish/run-tutorial-polish.sh <ev>` | **NOT RUN** — `STOP: browser not found at /usr/bin/chromium` (exit 2) |
| 4e | Tutorial-polish driver on Windows Edge 158 | Windows `node.exe drive-tutorial-polish.mjs --url … --viewport {1920x1080,1280x720} --phase {main,recovery,slowboot}` with `EDGE=msedge.exe` against fresh WSL servers | **G0, G1, G2, G4, G5, G6 PASS at both viewports. G3 FAIL at both** (pre-existing: the driver still expects the Step 1 prompt "Check the stand numbers and select a tree.", but the lesson says "Walk the plot and read the stand numbers." since 1895470a, and one Step 5 wording check fails; no lesson file was changed here) |
| 5 | Chapter 2 regression | `node tests/tutorial-planting/chapter2.test.mjs` | **PASS** — 40 tutorial-planting assertions |
| 6 | Full trunk gate | `bash Tools/MultiRackSitkaP1Lab/build/2d-gate.sh --p0ref-dir /home/jer/Development/CCF-Recovery-20261205/p0ref-seed --browser <ev>` | **FAIL (exit 1)** — G0 PASS, G1 PASS (P0 pre-seeded and verified 9a99f781…), G2 FAIL (Core.Tests 404/404 PASS, Phase1.Save.Tests 104/104 PASS, ui-smoke FAIL as row 3), G3–G7 and B NOT RUN. It did not refuse with exit 3, so the `--headless-only` rerun was not triggered. |
| 7 | Hygiene | `git diff --check`; `git status` | **PASS** — clean; the tree is clean after each commit; no stray process of mine |

## What is unverified

- Review repair 2 has one difference from before. G5's timeout + recovery sub-case now starts from a session that holds a
  non-starter woodland (seed 20261131), not the untouched fresh session. While the read is held, the page state is
  identical (no view), and after release the create is asserted the same way. A real-deadline timeout on a fresh session
  was proven at a57856f7 (§9) but is not re-run in the new two-load G5. The Linux `run-tutorial-polish.sh` was again not run
  (no Linux Chromium); the driver was run under Windows Edge.
- The owner's actual pop-up and freeze. (i) was never reproduced; (ii) is a real, fixed defect, but it is not proven to be what
  the owner hit.
- Repair 1 was browser-verified only with the read held (pending, timeout, recovery, release). A held read that returns
  an *existing* starter woodland after the timeout (reload case) was checked in source only: the step card then shows no
  note and no button, because `needsStarter` is false. The minimised-dock case (headline shown in the dock bar) follows
  from main.js `renderDockBar` and was not exercised in a browser. Neither was a screen reader announcement.
- The two intro-three-page browser runners and the Linux tutorial-polish runner were not run (no Linux Chromium). The
  tutorial-polish *driver* was run on Windows Edge instead. The coordinator's Windows-Edge browser tier is still needed.
- Trunk gate stages G3–G7 and B were never reached (G2 stops on the smoke, as at the base). `build/2d-gate/selftest.sh` was not run.
- Other suites that still click the removed Learn pagination were not updated or run: `tests/tutorial-flow-fix`,
  `tests/floating-tutorial-ux` and `tests/ui-redesign`. They also expect the old startup dialog, so they are already stale against the painted intro.
- A narrow window (900x600 tested) has `#woodland-open` covered by the status bar at the base too. That is a layout issue, not in scope.

## Unrelated work preserved / safety notes

- An Edge process (PID 16720, profile `C:\Users\hp\AppData\Local\Temp\ccf-edge-probe-profile`, started 08:55:47, before this
  session) was running. It is not mine and was left alone.
- **Rule deviation, reported:** my out-of-repo reproduction driver deleted its own just-created temporary Edge profile
  folders with a recursive `rmSync` for its first runs. I removed that once I noticed. No other recursive delete was run by me. The
  repository's own test scripts (smoke, tutorial-polish driver) delete their own scratch directories by design.
- Leftover temp folders of mine, not deleted: `%TEMP%\ccf-ilf-edge-14376-…`, `%TEMP%\ccf-ilf-edge-17600-…`,
  `%TEMP%\ccf-tutorial-polish-13836-…`, `%TEMP%\ccf-ilf\` (scripts and screenshots), and the per-run `srvfx-*` server copies inside
  the evidence directory. Every server I started was stopped by its exact fixture path.
- Storage triage before each push and before the trunk gate: 0 stornvme/disk/Ntfs events, C: free about 24.2 GB, P0 DLL hash
  unchanged (9a99f781…). Repeated for repair 1: 0 events, C: free 24.1 GB, P0 hash unchanged.
- Repair 1 temporarily swapped the reviewed `runner.js` into the worktree for the G5 mutation. It was restored from a saved copy,
  the sha256 was checked and Debug was rebuilt. No reset, clean or recursive delete was used. New out-of-repo items: `%TEMP%\ccf-ilf\r1-*`
  and `repair1/` in the evidence directory.

```text
WORKER ASSESSMENT (review repair 3):
Ready for re-review: Conditional. Both round-3 findings are repaired in the test only. G5's audit is cumulative across
both page loads, and it now also counts other 4xx responses. The duplicate-create window starts when the lesson's starter
is observed and lasts a full 2 s at exactly 1 POST. Each repair kills its mutant, and the round-3 driver passes the
start-up-error mutant. The repair-2 overstatement is corrected in place. Smoke and G3 remain red on the same pre-existing
assertions.
RECOMMENDED NEXT STEP:
- Independent reviewer: bounded re-check of round-3 Findings 1 and 2 against the review-repair-3 commit.
```

```text
WORKER ASSESSMENT (review repair 2, kept for the record):
Ready for re-review: Conditional. The round-2 Medium finding is repaired in the test only: G5 again proves that the
original Guided click creates the starter once after an in-time slow read (no retry, no retry button ever drawn), and
keeps the real-deadline timeout + retry case on a second page load. The new sub-case kills the reviewer-shaped mutant
while the retry sub-case still passes on it. Smoke/trunk and G3 remain red on the same pre-existing assertions.
RECOMMENDED NEXT STEP:
- Independent reviewer: bounded re-check of the round-2 finding against the review-repair-2 commit.
- Coordinator: Windows-Edge browser tier on that commit (slowboot now has two page loads, about 45 s per viewport).
```

```text
WORKER ASSESSMENT (review repair 1, kept for the record):
Ready for re-review: Conditional. Both review findings are repaired and gated in Edge at 1920x1080 and 1280x720: G5 now
asserts pending, the real 30 s timeout with a usable recovery control, and a single create. G0 requires the page 2 decode.
Both new gates kill their mutants. The owner's pop-up was not reproduced, and the smoke/trunk gate stays red on the same
pre-existing, unrelated assertions (M09, J01, J02, J99 area-switch) that this packet does not allow me to change.
RECOMMENDED NEXT STEP:
- Independent reviewer: bounded re-review of a57856f7 against Findings 1 and 2.
- Coordinator: run the Windows-Edge browser tier (intro-three-page runners, tutorial-polish) on a57856f7 or later.
- Manager: decide who repairs the stale smoke assertions (M09 #ccf-log; J01/J02/J99 for blank start, the intro and the removed
  #area-switch) and the stale G3 copy expectations, so G2 and later trunk-gate stages can run again.
- Owner: replay the intro on this branch; if a pop-up still appears, capture its text.
```
