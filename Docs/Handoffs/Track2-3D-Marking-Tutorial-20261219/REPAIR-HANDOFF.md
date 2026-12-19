# Track 2 — Repair Handoff: Interactive 3D Tree Marking + Scenario 1 Tutorial

- **Role:** Author, bounded repair round (one round only), Claude Opus 5.5.
- **Branch:** `docs/track2-3d-marking-tutorial-spec-20261219`.
- **Start:** `e60bdb08990e5b9c5a9259e895107606f597fb79` (author work `ce8cf0d6` + independent review). Confirmed equal to the remote
  tip after `git fetch origin --prune`.
- **Input:** `INDEPENDENT-REVIEW.md` (decision NEEDS CHANGES, one BLOCKING finding B-1, notes N-1…N-8).
- **Date:** 2026-12-19.
- **Scope:** documents and the offline prototype only. No Unity, no dotnet, no repository test suite, no desktop launcher.
  Nothing was merged.

## Commits in this round

| Commit | What |
|---|---|
| `8d5cafa4` | B-1 fix: `[hidden] { display: none !important; }` in `preview/index.html` |
| `b2452612` | Second fix found by the stronger harness: close the walk dialogs on Return and on Restart |
| `46600a1a` | `preview/smoke-harness.html`: checks what is drawn and what the mouse can reach |
| `9c92131e` | Notes N-4 and N-5: wording in spec 02 §3.3 and spec 04 (Lane C fence, Lane D) |
| this commit | `REPAIR-HANDOFF.md` (this file) |

The final head is the commit that adds this file. Its parent is `9c92131e`.

## 1. Reproduction before the fix (unmodified page)

I checked the page at `ce8cf0d6` against the working copy before editing. They are byte-identical apart from line endings.
I copied that page into a scratch folder outside the repository. I ran it in **headless Microsoft Edge** (`--headless=new`,
`--allow-file-access-from-files`, fresh throwaway profile, file URLs) with a scratch probe. The probe reads
`getComputedStyle(display)` for each of the five dialogs and calls `document.elementFromPoint` at the centre of key buttons.

Result on the unmodified page:

| State | Dialogs (`hidden` → computed `display`) | Topmost element over the button |
|---|---|---|
| Flow A first load | all five `hidden=true` → `flex` | Walk This Rack in 3D → a `DIV` in `#briefing` (**not clickable**) |
| Walk, welcome card up | four `hidden=true` → `flex`; welcome `hidden=false` → `flex` | Start Walking → a `DIV` in `#pause` (**not clickable**) |
| Walk after Start Walking | all five `hidden=true` → `flex` | hover bar → a `DIV` in `#pause` (**not clickable**) |
| Management after Return (step `walk-review`, Work Plan open) | all five `hidden=true` → `flex` | Approve → a `DIV` in `#briefing` (**not clickable**) |
| Flow B first load | briefing `hidden=false` → `flex`, the other four `hidden=true` → `flex` | Begin Scenario 1 → the button (clickable, because the briefing is the last dialog in its screen) |

A 1920×1080 screenshot of the unmodified first load showed the Flow B briefing ("In Flow B your opening walk is
interactive…") drawn over Flow A Management, with everything behind it dimmed. That matches B-1 exactly.

## 2. The fix

**B-1.** `.modal { display: flex }` is author CSS, so it beats the browser's own `[hidden] { display: none }` rule. The page now
states that rule again at the top of its CSS:

```css
[hidden] { display: none !important; }
```

**Audit of everything else that is shown or hidden.**
- Elements toggled with the `hidden` attribute: `#receipt`, `#plan`, `#reticle`, `#obj`, `#inspect`, `#toast` and the five
  dialogs. None of the first six has a `display` rule in the page CSS, so the browser rule already worked for them. The new
  global rule covers them all anyway.
- Elements toggled with classes: `.screen` / `.screen.on` (`display: none` / `block`). These are correct. No other class
  toggles visibility.
- No inline `style.display` is set anywhere. The script sets inline `style` only for the reticle position and the frame
  scale.

**Second problem found by the stronger harness (fixed in `b2452612`).** After **Return to Management**, `#pause` kept
`hidden=false`. `returnToManagement()` cleared `state.paused`, but `render()` redraws the walk HUD only while the walk screen
is showing, so the pause dialog was never re-hidden. It was not drawn, because its walk screen is `display: none`. But the
dialog state was stale until the next walk opened. `returnToManagement()` now closes the pause and welcome dialogs.
**Restart storyboard** now also resets them; before, it reset only the three Management dialogs.

## 3. Harness: fails on the old page, passes on the fixed page

`preview/smoke-harness.html` keeps all 27 original checks and adds 32 more (59 in total). In each state it checks:
- **which dialogs are drawn:** exactly the expected ones have a computed `display` other than `none` and `hidden=false`;
  every other dialog has `display: none` and `hidden=true`;
- **what the mouse can reach:** `document.elementFromPoint` at the centre of the button returns that button or one of its
  children, and the button is inside the viewport.

It covers these states: Flow A first load, opening, walk welcome, walk after Start Walking, walk paused, Management after
Return (also at 1280×720), Restart, no desktop app, after Mark in Overhead, Flow B first load, Flow B opening, Flow B walk
welcome, Flow B walk after Start Walking and Flow B Management after Return. The mouse checks cover Walk This Rack in 3D,
Work Plan, Cancel, Start Walking, a hover-bar key, Return to Management (pause card), Approve, Mark in Overhead and
Begin Scenario 1. The harness now prints a `TOTAL n PASS, m FAIL` line.

All runs used headless Edge, `--headless=new --allow-file-access-from-files --virtual-time-budget=20000 --dump-dom`:

| Harness | Page | Result |
|---|---|---|
| new harness | old page (`ce8cf0d6`, copied outside the repo next to a copy of the new harness) | **32 PASS, 27 FAIL**, `ERRORS: none`. Every dialog check fails, and every mouse check fails except Begin Scenario 1 (Flow B) |
| new harness | `8d5cafa4` (CSS fix only) | 52 PASS, **7 FAIL**: stale `#pause hidden=false` after Return, and in every later state until the next walk |
| new harness | fixed page (`b2452612` and later; the page is unchanged after it) | **59 PASS, 0 FAIL**, `ERRORS: none` |
| original harness (`ce8cf0d6`) | fixed page | **27 PASS, 0 FAIL**, `ERRORS: none` (no regression) |

On the final commit, I re-ran the new harness from its committed location in the repository: 59 PASS, 0 FAIL,
`ERRORS: none`.

## 4. Screenshots of the fixed page (headless Edge)

I took twelve captures with a scratch driver page. It loads the fixed page full-window in an iframe, then clicks through to
each state: **Walk This Rack in 3D** or **Begin Scenario 1**, then **Start Walking**, Crop Tree 14, Habitat Tree 7, Fell
Tree 19, Esc, then **Return to Management**. The two window sizes were 1920×1080 (page viewport 1920 x 1080) and 1280×720
(page viewport 1280 x 720). The images stay in a scratch folder outside the repository; no binaries are committed. I looked
at every image.

| State | 1920×1080 | 1280×720 |
|---|---|---|
| Flow A, Management first load | No dialog. Map, "Walk This Rack in 3D" and the "Mark Rack 1 at Eye Level" card are clear | Same; no dialog |
| Flow B, Management first load | Only the Scenario 1 briefing, as intended. Management is dimmed behind it; no other dialog stacked | Same |
| Flow A, walk after Start Walking | No dialog or dim layer. The forest is fully visible; objective card "Done" with "Esc → Return to Management"; hover bar for Tree 19 "Marked to Fell"; blue ring, white triangle and orange slashes drawn | Same; the objective card is on one line |
| Flow B, walk after Start Walking | Same as Flow A, header "Opening walk · Objective · Done" | Same |
| Flow A, Management after Return | No dialog. Draft Work Plan open (Tree 5, 19 Pending Fell, 3 and 14 Crop, 7 Habitat, all "staged — awaiting your approval"); Approve / Execute (disabled) / Close visible; receipt "3 marks staged"; step `walk-review` | No dialog. **Cosmetic, not fixed:** the open Work Plan panel overlaps the receipt's title line ("Back from Rack 1 — 3 marks staged…"). The receipt list and Dismiss stay visible, and the harness confirms Approve is clickable |
| Flow B, Management after Return | No dialog. Work Plan with Tree 19, 14, 7; receipt "Back from the woodland — 3 marks staged"; step "Here's What You Marked" | No dialog; no overlap |

## 5. Notes addressed (wording only)

- **N-4 (rival list in browser-only play).** Spec 02 §3.3 now says where the page gets `rivalsOf`. The page calls
  `GET api/unity-bridge/rack-snapshot?rack=<index>` itself, when the `rack1-framework` step starts, after each map mark and
  after a walk returns. No walk, lease or desktop app is needed: the bridge routes are always registered
  (`MultiRoutes.cs:304`), and the writer guard wraps only POSTs (`MultiApi.UnityBridge.cs:40-45`, `:47`, `:159`). I checked
  this with `git show 300d6796:<path>`. Spec 04 Lane D now points to this instead of "the read the page performs after
  return". Spec 03 needed no change, because it does not describe the page's data reads.
- **N-5 (Lane C fence).** Spec 04 Lane C's writable fence now lists `Assets/ForestPrototype/UI/StandaloneSessionMenu.Walk.cs`
  (`PauseCard` only, for spec 03 §5 and §6 AX-3). I verified the path with
  `git ls-tree -r --name-only 2e156ee5 | grep StandaloneSessionMenu`.
- N-1, N-2, N-3, N-6, N-7 and N-8 are outside this round's writable files or need no change. They are left as the review
  recorded them.

## 6. Checks

| Check | Result |
|---|---|
| `git diff --name-only e60bdb08990e5b9c5a9259e895107606f597fb79..HEAD` | Only `preview/index.html`, `preview/smoke-harness.html`, spec 02, spec 04 and this file |
| Privacy grep of the round's diff (home paths, e-mail patterns, GitHub URLs, account names) | No hits |
| Offline check of added prototype lines (`http`, `src=`, `href=`, `@import`, `url(`, `fetch`, `XMLHttpRequest`, `WebSocket`, `<link`) | No hits |
| Script errors in Edge across all harness runs | None |

## 7. Not verified

- Only headless Edge (Chromium) was used. No Firefox, no Safari and no headed browser with a real mouse were tried.
  `elementFromPoint` is the pointer evidence.
- Node.js is not installed, so no `node --check` was run.
- No Unity, dotnet, repository test suite or desktop launcher was run. The spec wording changes in N-4 and N-5 were checked
  by reading the code at the cited commits, not by running it.
- The T3 preview browser accepts only http(s) URLs, and no server was started, so it was not used.
- The 1280×720 overlap between the Work Plan panel and the return receipt is a cosmetic layout issue in the mock. It is
  recorded here, not fixed.
