# Review packet: Scenario 1 tutorial & encyclopedia overhaul (Lane 3)

- Candidate: `feat/multi-2d-playtest-tutorial-overhaul-v1` (see `BUILDER-RESULT.md` for the commit).
- Base: `132502461a7335a695f4e9de118347adb20bd85b` (`origin/integration/2d-sim`).
- Scope fence (must hold): only `src/Ui/multi/tutorial/**`, `src/Ui/multi/encyclopedia/**`, `tests/intro-three-page/**`,
  `tests/tutorial-planting/**`, `tests/encyclopedia/**`, `Docs/Handoffs/MultiRack-Simulation-20261207/playtest-tutorial-overhaul/**`.
- **Verdict: see `SOL-INDEPENDENT-REVIEW.md` on `review/multi-2d-playtest-tutorial-overhaul-v1`.** That file carries the
  fence, gate and requirement results for candidate `330f2d9a` and the repaired head `f6546995`, and an APPROVE decision.
  **It is an author self-check, not the independent cross-family review this packet requires**: it was produced by
  DeepSeek V4.1 Flash, the same model that built the branch, because Codex GPT-6.2 Sol was not available. The independence
  requirement therefore remains outstanding.

## 1. Fence

```bash
git diff --name-only 132502461a7335a695f4e9de118347adb20bd85b..HEAD    # must list only the fence above
git diff --stat 132502461a7335a695f4e9de118347adb20bd85b..HEAD
```

Expect 9 changed files (7 product modules, 2 test modules) plus this handoff folder. `main.js`, `store.js`, `multi.html`,
`multi.css`, `panels/**`, `map/**`, `dialogs/**`, `src/Core/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`,
`Docs/Project/**` and `.p0ref` must not appear.

## 2. Gates (all must be green)

```bash
dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release         # 0 warnings, 0 errors
node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs                      # PASS, acyclic, 1 script tag
node Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs      # checks=128 failed=0
node Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs           # 45 assertions PASS
node Tools/MultiRackSitkaP1Lab/tests/encyclopedia/encyclopedia.test.mjs            # checks=29 failed=0
```

(The first needs the documented `build/build-p0-core-ref.sh` bootstrap; `.p0ref` is git-ignored.)

## 3. The six settled requirements, and where to see each one

| # | Requirement | Verify |
|---|---|---|
| 1 | Camera controls, shortcuts and candidate overlays taught early in Chapter 1 | `01-reading-releasing.js` step `camera` (first step) and step `crop` (overlay intro). Encyclopaedia test section 6b asserts the pan pad, the 2.5D drag directions, wheel zoom, `[` `]` `M` `T` `?`, and both candidate toggles with their reasons. |
| 2 | Order Crop → competitors → Habitat, and the competitor shortcuts at the marking step | step order assertion in the encyclopaedia test; `mark` names `1`–`5` and middle-click. |
| 3 | One crowding wording + unlocked entry + link from "Show me how" | no `CI share` anywhere in chapter copy; `crown-thinning` open at `mark`; `howTopic` rendered by `runner.js` and asserted in the encyclopaedia test. |
| 4 | No "select 4 Crop Trees"; compacted thinning; pre-Execute <15.0% warning | `wave1` prompt/note; `reviewPlan` merged into `execute1`; `renderThinningWarning` + `CHROME.thinningUnderTarget*`; one-decimal unit tests in `chapter2.test.mjs` section 3c; runner drive in the evidence folder. |
| 5 | Post-advance step points at History, not Learn → Then vs. Now | step `growthResponse`, `showMe: { focusId: 'history-open' }`, and the assertion that no "Then vs. Now" text survives in it. |
| 6 | Chapter 2 reworked around ongoing thinning and species light needs | `chapter2.test.mjs` "Chapter 2 is framed as ongoing thinning" assertion block; the `intro`, `inspect-gap`, `choose-planting`, `inspect-young-trees` and `chapter2-complete` copy. |

## 4. Known deviations from the packet's wording (judge whether they are right)

1. **Drag directions**: the packet says left-drag pans and right-drag rotates. The engine uses OrbitControls defaults —
   LEFT = rotate/orbit, RIGHT = pan, wheel = zoom (`map/view25d/vendor/OrbitControls.js:358`, no override in `adapter.js`).
   The copy teaches the real bindings.
2. **No WASD / arrow-key panning exists** at this base (no keyboard pan handler in `main.js` or the map modules). The copy
   names the on-screen `W`/`N`/`S`/`E` pad instead.
3. **No Spacebar binding** for adding ticked competitors; the documented shortcut is `1`–`5` plus middle-click
   (`store.js` `SHORTCUTS`). The copy teaches that.
4. **No "Growth & Response" section exists** in History at this base, on any branch. The copy points at History's Overview
   charts and per-year observed outcome and calls the reading the growth and response of the stand.
5. **`compare1` → `growthResponse`** (the id changed). `main.js` still maps the old id to Learn → Then vs. Now; renaming
   makes that stale highlight inert rather than contradictory, but the mapping itself cannot be cleaned inside this fence.
6. **The Competitors panel header still says "CI share"** (`panels/fell-draft.js:92`, outside the fence). The tutorial says
   "crowding share". One-line follow-up needed for full consistency.

## 5. Things a reviewer should actively try to break

- Exactly 15.0% must clear the warning **and** complete `execute1`; 14.9% must do neither. (Unit-tested; also drive it.)
- A partially executed thinning (some work already carried out) must still measure the total from the step baseline, so the
  warning does not disappear after a first small execution.
- Money off must not talk about fees (the sentence is dropped) and must not show the warning at all while `execute1` is
  "uncheckable".
- A player who had completed the old `compare1`/`reviewPlan` must not throw on resume (progress falls back to the first
  unfinished new step).
- The `howTopic` link must open the Encyclopedia with the step's own reason quoted once, and only while "Show me how" is open.

## 6. Verdict template (fill in when the review runs)

```
Reviewer:            <model / thread>
Candidate:           <40-char SHA>
Fence:               PASS / FAIL  (<detail>)
Build 0W/0E:         PASS / FAIL
Module graph:        PASS / FAIL
Fast tests 3/3:      PASS / FAIL
Req 1..6:            PASS / PASS / PASS / PASS / PASS / PASS   (or the failures, with file:line)
Deviations 1..6:     accepted / rejected (<why>)
Verdict:             APPROVE / NEEDS CHANGES (<blocking items>)
```
