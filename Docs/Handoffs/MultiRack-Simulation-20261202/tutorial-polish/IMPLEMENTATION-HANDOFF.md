# Implementation handoff — 2D tutorial content, illustrated 3-page intro and smooth start (Lane A)

```text
IMPLEMENTATION HANDOFF
Task: CCF 2D TUTORIAL CONTENT, ORIGINAL 3-PAGE INTRO & SMOOTH START (LANE A) — TUTORIAL-POLISH-20261202
Worker: Claude Opus 5.5 (Claude Code CLI, T3 sub-agent). Requested: Claude Opus 5.5, effort high. Executed: Claude Opus 5.5;
        the effort setting cannot be observed from inside the session, so it is not confirmed here.
Role: Sole implementation writer (D-091 single-writer lane). No subagents, no delegation, no merge, no PR.
Branch: feat/multi-2d-tutorial-content-intro-20261202-v1
Base: origin/integration/2d-sim @ e2fcc76812f2f82737c10a3c2844a719eaa9ec64 (verified equal to the worktree HEAD before work)
Context commit: e2fcc76812f2f82737c10a3c2844a719eaa9ec64
HEAD: code 9bfccb797b6a42a8633ff53a63f38dd5dfe7da03; feature HEAD = the commit adding this file (see the return message)
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261202/tutorial-polish/IMPLEMENTATION-HANDOFF.md
GITHUB HANDOFF COMMIT: the docs commit directly on top of 9bfccb79 on the feature branch
EXTERNAL EVIDENCE ARCHIVE: /home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202 (mode 700)
```

## Lineage

| Item | Value |
|---|---|
| Worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-TutorialPolish-20261202` |
| Branch | `feat/multi-2d-tutorial-content-intro-20261202-v1` |
| Base | `e2fcc76812f2f82737c10a3c2844a719eaa9ec64` (origin/integration/2d-sim) |
| Code HEAD | `9bfccb797b6a42a8633ff53a63f38dd5dfe7da03` feat(2d-tutorial): illustrated three-page intro, flash-free starter woodland, Tutorial 1 copy |
| Feature HEAD | docs commit adding this handoff (on top of `9bfccb79`) |
| Read-only 3D reference | origin/main `bdeb6a324acaf4129c10fb0846faac8b64974360` (`ScenarioOneOnboardingCopy.cs`, `specs/scenario-one-three-page-onboarding-v1/spec.md`, `references/page-{1,2,3}-locked.png`), read with `git show` only |

## Files changed (`git diff --name-only e2fcc768..HEAD`)

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js`: intro illustration data, captions, two chrome strings, SVG builders, `applyStyle()`, `renderIntroIllustration()`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js`: two-column intro layout, wider dialog via CSSOM, quiet starter create, in-card loading note
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js`: Step 1 / Step 5 / Step 9 copy, plus a header note about the B-2 exception
- `Tools/MultiRackSitkaP1Lab/tests/tutorial-playtest-polish/drive-tutorial-polish.mjs` (new): headless-Chromium G1–G3 driver
- `Tools/MultiRackSitkaP1Lab/tests/tutorial-playtest-polish/run-tutorial-polish.sh` (new): per-viewport fresh-server runner
- `Docs/Handoffs/MultiRack-Simulation-20261202/tutorial-polish/IMPLEMENTATION-HANDOFF.md` (this file)

No new `.js` file under `tutorial/**`. Serialized Unity files touched: none. Assets: none. Simulation/save impact: none. Core,
the save format and the API are unchanged. The quiet starter path posts the same request body that the dialog already sent.

## Requirement → implementation

| # | Requirement | Implementation |
|---|---|---|
| 1 | Restore the 3-page intro with a bounded illustration box per page | `renderIntroIllustration(page)` builds a `<figure class="tutorial-intro-figure">` holding an inline SVG (`aria-hidden="true"`, `focusable="false"`, `data-intro-art`) and a visible `<figcaption>` that gives the same meaning in words. `renderIntroPage()` puts the text column (`flex: 1 1 20rem`) and the figure (`flex: 1 1 22rem`) in a `flex-wrap` row, so they sit side by side on wide dialogs and stack when narrow. The dialog is widened with CSSOM (`width: min(72rem, calc(100vw - 2rem)); max-width: none`) because `multi.css` caps `.tutorial-opening` at 32rem and is outside the fence. Everything is styled through `element.style.*`: no `<style>` blocks and no `style=""` attributes, so `style-src 'self'` is respected. |
| 1·P1 | Plantation → selective transformation → developed continuous cover | `progressionArt()`: uniform two-row Sitka block → retained tall conifers, stumps, a sunlit opening with seedlings, a young conifer and a small oak → mixed large/middle/young conifers and broadleaves. Headings: Before / Transformation / Continuous cover. Lead, points and footer unchanged. |
| 1·P2 | Five-stage cycle (Observe the stand → Retain and select → Create space and light → Regenerate and establish → Review and repeat) | `cycleArt()`: five numbered nodes on a ring with clockwise arc arrows, an icon in each node (eye, kept conifer with a tick, sun, seedling, circular arrow), labels placed around the nodes so none crosses the ring, and "Repeat over many years" in the centre. |
| 1·P3 | Even-aged Sitka → repeated selective management (circular arrow) → long-term goal with Sitka, oak and beech | `transformationArt()`: plantation → two-arc circular arrow with "Repeated selective management / over many years" → mixed panel with Sitka, oak and beech, plus a Sitka/Oak/Beech colour key. Page copy and the three opening choices are unchanged. |
| 1·nav | Back/Next, "Page n of 3", page 3 ends with the three choices, usable keyboard focus | Unchanged pager logic. The choices are laid out as `repeat(auto-fit, minmax(14rem, 1fr))` (one row when there is room), and the nav row spans the grid. Focus moves to Next, or to the first choice on page 3, after each page change. Verified with keyboard Enter (page 1→2) and mouse clicks. |
| 2 | No Woodland Builder flash after "Start Guided Tutorial" | New `createStarterQuietly(starter)` in `runner.js` posts `api/multi/woodland/new` with the same body `dialogs/woodland.js submitNewWoodland()` builds for a starter recipe: `choice: 'custom'`, the lesson recipe, `presetId: null`, `builder: null`, the fence, `economyEnabled`, `confirmDiscardUnsaved: false`, jay/nearby-oak/storm/deadwood switches, `siteMoisture`. It mirrors the success branch line for line: `resetSessionUiState`, `clearAlert`, `refreshMultiStandFrame` for ≥3 racks or `applyPayload` otherwise, `announce`, `hooks.refreshReviewPreview`, history/details refresh. While the POST is in flight the step card shows "Setting up the tutorial woodland…" (`role="status"`), so there is no blank stall. `onOpeningChoice` and the step card's "Create the starter woodland" button both use it. Recipe values come from lesson data, and no forestry arithmetic was added. |
| 2·fail | Honest failure behaviour | Unsaved progress (`state.hasUnsavedProgress === true`, or a `WoodlandUnsavedProgress` refusal) and a transport failure (no confirmed answer) fall back to the existing `createStarterWoodland()` dialog path, which keeps its explicit discard confirmation and status line. A Core refusal re-applies the refused view as the dialog does, then shows `showRefusal('Tutorial woodland', notice)`. A page-server guard shows `showGuardRefusal(...)`. A budget answer shows `showBudgetExceeded`. In every failure case the current woodland is kept and the step card still offers "Create the starter woodland". |
| 2·dismiss | Closing the intro leaves New / Saves / Learn usable | Not changed by this lane (`maybeOpenOpening`, `main.js` blank start untouched). Re-checked: screen-polish G1 PASS at HEAD (prompt and all three buttons usable after dismiss). See Regression. |
| 3·S1 | Step 1 prompt exactly "Check the stand numbers and select a tree.", no "living tree" anywhere in Step 1, plain-English DBH and Basal Area with the 40–55 m²/ha range | `note` explains Average DBH (average trunk width at chest height, about 1.3 m up) and Basal Area (how tightly packed the stand is; trunk cross-sections in one hectare added together), and keeps the 5 m / 10 m ruler. `why` gives the typical numbers: DBH climbs as released trees grow; an unthinned Sitka plantation often starts around 40–55 m²/ha or even higher, steps down safely at each thinning and creeps back up. `how` now says "click any tree". |
| 3·S5 | Competitor judgement | `note`: larger, closer main-canopy trees pressing into the upper crown, not small suppressed understorey stems. `how`: the crowding share (the panel's "CI share %") is a clue combining size and closeness, "not an order to cut #1". `why`: balance freeing the crown against wind shelter (avoid opening every side at once), keep valuable neighbours (strong straight stems, rare species, habitat trees), and "There is no single right tree." |
| 3·S9 | Prompt/how not duplicates, no forced Learn tab | prompt (judgement): "Judge whether Thinning 1 gave your Crop Trees enough room." note (what to look for): trunk/crown growth and the top-bar shift. how (mechanics): "Click one of your original Crop Trees on the map, then read the Then vs. Now table…". "Learn tab" removed. `showMe` (pane `learn`, `learn-then-now`) unchanged. |
| 4 | Targeted verification | `tests/tutorial-playtest-polish/` (below). |

## Verification run (exact commands)

```bash
cd Tools/MultiRackSitkaP1Lab
dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental      # Build succeeded, 0 Warning(s), 0 Error(s)
node build/2d-gate/module-graph.mjs                                 # MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag
tests/tutorial-playtest-polish/run-tutorial-polish.sh /home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202
#   → OVERALL PASS, 6/6 gates (G1–G3 × 1920x1080, 1280x720), run at HEAD 9bfccb79, Chromium 156.0.8078.79, node v26.14.0
REVIEW_SHOTS=1 tests/tutorial-playtest-polish/run-tutorial-polish.sh /home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/review-run
#   → OVERALL PASS (adds reviewer captures of page 3 and the first tutorial screen)
tests/screen-polish-ui/run-screen-polish.sh /home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/regression-screen-polish
#   → extra regression: OVERALL FAIL 2 PASS / 4 FAIL, the same failures as at the base (see "Regression" below)
```

Each run starts the built UI on a fresh scratch copy of `fixtures/derived` with an isolated `XDG_DATA_HOME` and removes it
afterwards. The capability URL is redacted from all logs.

### Gate results (from `tutorial-polish-summary-<viewport>.json`)

| Gate | 1920×1080 | 1280×720 |
|---|---|---|
| G1 intro pages | PASS. SVG boxes 534×193 / 534×362 / 534×225 px, 75 / 39 / 60 drawn shapes, all `aria-hidden`, captions 235/133/201 chars, layout side-by-side on every page. Dialog 1152×458 / 609 / 542 with scroll = client in both axes, doc and body scroll = client (1920×993). Counter "Page 1/2/3 of 3". Enter 1→2, click 2→3, Back → "Page 2 of 3", Next → "Page 3 of 3". Focus stayed in the dialog. | PASS. 534×193 / 534×279 / 534×225, same shape counts, side-by-side, dialog 1152×458 / 525 / 542, zero overflow (doc/body 1280×633). Same navigation and focus results. |
| G2 smooth start | PASS. 61 frames sampled from click to settle: woodland-dialog open frames 0, open and visible frames 0, open-attribute mutations 0. First crown at frame 23 (688 ms). Loading note seen on 20 frames. 288 crowns, 2 racks, step card `observe` shown, no dialog open, blank start cleared. Console/page errors 0, CSP 0, 404/5xx 0. | PASS. 57 frames: 0 / 0 / 0. First crown at frame 20 (541 ms). Loading note on 17 frames. 288 crowns, 2 racks, `observe` card. Errors 0, CSP 0, 404/5xx 0. |
| G3 copy | PASS. Step 1 (rendered card and floating prompt) exact. No "living tree". DBH/BA meaning and the 40–55 m²/ha range present. Step 5: all six criteria. Step 9 prompt/how word overlap 0.10 (limit 0.35), no "Learn tab", Then vs. Now kept. | PASS (identical) |

Engine figures for the starter woodland, read from the view and only displayed: Average DBH 20.17 cm, Basal Area
**58.57 m²/ha**, 288 living trees.

### Regression (existing screen-polish suite, not required by the packet)

`tests/screen-polish-ui/run-screen-polish.sh` at HEAD 9bfccb79 gives **OVERALL FAIL: 2 PASS, 4 FAIL** (evidence `regression-screen-polish/`):

- PASS G1 blank start at both viewports. Zero crowns, rack parts or metrics over 214/225 frames, also after a reload. After
  the intro is dismissed: prompt shown, `woodland-open`, `saves-open` and `learn-open` all usable. This covers requirement 2·dismiss.
- FAIL ×2 `main` flow: "cannot click `[data-tutorial-opening="guided"]` (not rendered)". The driver clicks the choice while
  the intro is on page 1, but since the intro-flow-fix merge the choices appear only on page 3.
- FAIL ×2 `learn` flow (G5 and the Lesson-1 start): "covered at its centre".

**The same 4 failures occur at the base.** I checked this by temporarily restoring the three base tutorial files
(`git checkout e2fcc768 -- …`), rebuilding and rerunning (evidence `regression-screen-polish-BASE/`: identical
1 PASS + 3 FAIL per viewport), then restoring HEAD and rebuilding. They are pre-existing driver/flow incompatibilities in
`tests/screen-polish-ui/` (outside this lane's writable paths), not regressions from this change. Recommended for the
integrator: update that driver to page through the intro before choosing, and investigate the Learn-flow covering.

### Screenshots

- Required, at the repo-external evidence root:
  - `/home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/intro-page1-with-illustration-1920x1080.png`
  - `/home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/intro-page2-with-illustration-1920x1080.png`
- Reviewer extras: `review-run/review/intro-page3-{1920x1080,1280x720}.png`, `review-run/review/tutorial-start-{1920x1080,1280x720}.png`
- Also in the evidence folder: `run.log`, `tutorial-polish-summary-{1920x1080,1280x720}.json`, `dotnet-build.log`,
  `module-graph.log`, `ref/page-{1,2,3}-locked.png` (extracted read-only references), `superseded/` (pre-commit iteration
  runs; not evidence for the final HEAD).
- Screenshots are not committed to the repository (no binary assets added).

## Fence diff

- `git diff --name-only e2fcc768..HEAD`: only `src/Ui/multi/tutorial/**`, `tests/tutorial-playtest-polish/**` and this
  handoff folder. **FENCE-OK.**
- No new `.js` under `tutorial/**` (no `MultiRoutes.cs` / `SitkaP1.Ui.csproj` change needed).
- `git diff --quiet` over `multi.html`, `multi.css`, `main.js`, `store.js`, `panels/`, `dialogs/`, `map/`, `specs/`,
  `Assets/`, `Packages/`, `ProjectSettings/`, `src/Core/`, `src/Ui/wwwroot/`, `fixtures/`, `build/`: **untouched**.
- CR count in the diff: 0. No BOMs (all files start with `//` or `#!`). Build outputs are git-ignored, and the working tree
  is clean after the build.

## Deviations

1. **Stale packet filenames.** No `tutorial/presentation.js` or `tutorial/starter.js` exists at `e2fcc768`. The intro lives
   in `tutorial/curriculum.js` (`INTRO_PAGES`, `OPENING_CHOICES`, `CHROME`) and is rendered by `tutorial/runner.js`, so the
   work went there as the packet instructed.
2. **B-2 / spec follow-up (out of fence).** `lessons/01-reading-releasing.js` is marked owner-verbatim under ruling B-2. The
   'observe', 'mark' and 'compare1' copy was revised under this packet's explicit owner instruction, and the file header now
   says so. `specs/multi-2d-tutorial-part1-v1` (Appendix A.1) still carries the earlier wording, and its §5.2 intro text has
   no illustration requirement. A spec owner should bring both in line.
3. **Basal Area range vs this starter woodland (D-030 honesty).** The packet's range "around 40–55 m²/ha" is below what the
   engine reports for the tutorial's own starter plot (58.57 m²/ha at Year 0). Copy that the top bar contradicts on the first
   step would mislead, so I wrote "around 40–55 m²/ha **or even higher**". The 40–55 range and the gate are kept. **Owner
   check requested:** keep this wording, or restate the range (for example "50–60 m²/ha")?
4. **Learn-menu "Start" still uses the dialog path (out of fence, for the integrator).** `main.js startLessonWoodland()`
   (Learn → lesson list → Start on the blank start) calls `dialogs/woodland.js createStarterWoodland()` directly, so that
   path can still flash the builder. Fixing it needs a one-line `main.js` change, for example exporting
   `createStarterQuietly` from `runner.js` and calling it there. Not done: `main.js` is fenced.
5. **The packet's "Tutorial, New Woodland, Load Save" menu does not exist at this base.** The blank start offers the
   toolbar New / Saves / Learn and the prompt "Create a new woodland, load a save, or open Learn to begin". This lane did not
   add a new menu.
6. **Illustration labels vs page-2 list wording.** The page-2 SVG uses the original five stage names (Observe the stand,
   Retain and select, …) as the packet required. The existing text list keeps the 2D wording (Observe, Choose Crop Trees,
   Make space, …), so the two describe the same five steps in slightly different words.

## Known limitations / not directly verified

- The refusal, guard, budget, transport and unsaved-progress branches of `createStarterQuietly` were **not exercised** by
  a test. A fresh session has no unsaved progress and Core accepts the recipe. They mirror the dialog's existing branches
  by inspection only.
- The step card's "Create the starter woodland" button (shown only when a starter-bound action step runs on another
  woodland) now uses the quiet path too, but no test clicks it.
- At 1280×720 the Step 1 card scrolls inside the tutorial dock because the note is longer. The dock height comes from
  `multi.css` (outside the fence), and the typical-number guidance was moved into "Why does this matter?" to limit this.
- The illustrations are simple teaching diagrams, not the photographic art of the 3D references, and they are not engine
  output. The ecological content (even-aged start, selective release, regeneration in openings, mixed long-term goal)
  follows the approved 3D onboarding copy. "Chest height (about 1.3 m up)" is the standard breast-height convention. "Taking
  basal area down gradually keeps the stand stable" is established forestry guidance (heavy first thinnings raise wind risk),
  stated without numbers.
- Unity, Core/Save sweeps, `selftest.sh` and the legacy smoke scripts were not run (skipped by the packet). No Unity claim
  is made.

## Unrelated work preserved

The worktree was clean at `e2fcc768` before work and is clean after the commits. No other branch was pushed, and nothing
was merged, rebased or force-pushed.

## Decisions needed

- Owner: Basal Area range wording (Deviation 3).
- Integrator: whether to route the Learn-menu Start through the quiet path (Deviation 4), and the spec Appendix A.1 / §5.2
  update (Deviation 2).

## Worker assessment

Ready for review: **Yes**, for independent non-author review of `9bfccb79` (same-author self-review not performed).

Recommended next step: independent review of the code diff and evidence. Then, at integration time, the `main.js`
Learn-start follow-up and the spec copy update.
