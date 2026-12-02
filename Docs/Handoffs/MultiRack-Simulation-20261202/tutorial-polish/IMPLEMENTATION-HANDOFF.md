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
HEAD: code (Repair 1) cc8201f2150f8b9bc4c8bfecf2c5a6da44576814; feature HEAD = the docs commit updating this file on top of it
      (see the return message). Original code 9bfccb797b6a42a8633ff53a63f38dd5dfe7da03, original handoff 1ce9c1dd00b04c952c27f57424d942437e241311.
REVIEW ADDRESSED: review/multi-2d-tutorial-content-intro-20261202-v1 @ 6266028157cfc325663f92391d4b8d56cc238bd9 (NEEDS CHANGES on 1ce9c1dd)
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261202/tutorial-polish/IMPLEMENTATION-HANDOFF.md
GITHUB HANDOFF COMMIT: the docs commit directly on top of cc8201f2 on the feature branch
EXTERNAL EVIDENCE ARCHIVE: /home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202 (mode 700)
```

## Lineage

| Item | Value |
|---|---|
| Worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-TutorialPolish-20261202` |
| Branch | `feat/multi-2d-tutorial-content-intro-20261202-v1` |
| Base | `e2fcc76812f2f82737c10a3c2844a719eaa9ec64` (origin/integration/2d-sim) |
| Code HEAD (original) | `9bfccb797b6a42a8633ff53a63f38dd5dfe7da03` feat(2d-tutorial): illustrated three-page intro, flash-free starter woodland, Tutorial 1 copy |
| Handoff (original) | `1ce9c1dd00b04c952c27f57424d942437e241311` docs(handoff): tutorial-polish Lane A implementation handoff |
| Code HEAD (Repair 1) | `cc8201f2150f8b9bc4c8bfecf2c5a6da44576814` fix(2d-tutorial): Repair 1 — Step 1 starter retry, no transport auto-retry, hardened gates |
| Feature HEAD | docs commit updating this handoff (on top of `cc8201f2`) |
| Read-only 3D reference | origin/main `bdeb6a324acaf4129c10fb0846faac8b64974360` (`ScenarioOneOnboardingCopy.cs`, `specs/scenario-one-three-page-onboarding-v1/spec.md`, `references/page-{1,2,3}-locked.png`), read with `git show` only |

## Files changed (`git diff --name-only e2fcc768..HEAD`)

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js`: intro illustration data, captions, two chrome strings, SVG builders, `applyStyle()`, `renderIntroIllustration()`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js`: two-column intro layout, wider dialog via CSSOM, quiet starter create, in-card loading note
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js`: Step 1 / Step 5 / Step 9 copy, plus a header note about the B-2 exception
- `Tools/MultiRackSitkaP1Lab/tests/tutorial-playtest-polish/drive-tutorial-polish.mjs` (new): headless-Chromium G1–G3 driver, plus the G4 recovery phase (Repair 1)
- `Tools/MultiRackSitkaP1Lab/tests/tutorial-playtest-polish/run-tutorial-polish.sh` (new, mode `100755`): fresh-server runner per viewport and phase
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
| 2·fail | Honest failure behaviour (as repaired in Repair 1) | **Unsaved progress** (`state.hasUnsavedProgress === true`, or a `WoodlandUnsavedProgress` refusal) opens the existing `createStarterWoodland()` dialog, because only that dialog has the explicit discard confirmation. That is a deliberate confirmation, not a flash. **Core refusal**: the refused view is re-applied as the dialog does, then `showRefusal('Tutorial woodland', notice)`. **Page-server guard**: `showGuardRefusal(...)`. **Payload budget**: `showBudgetExceeded`. **Transport loss** (no confirmed answer): nothing is re-sent automatically and no dialog opens. The step card shows "The page server did not answer, so the tutorial woodland may not have been set up…" (`role="alert"`, `data-tutorial-starter-error="transport"`) just above the retry. In all of these except unsaved progress, the current woodland is kept, and whenever the lesson's starter woodland is not loaded the step card offers **"Create the starter woodland"**. That now includes read steps (Step 1 `observe`, Step 2 `trees`), so a failed start from page 3 has an immediate in-card retry. If a lost request did reach Core, the retry carries the old command fence: Core refuses it as stale and returns the current view (the starter), so a retry cannot create the woodland twice. |
| 2·dismiss | Closing the intro leaves New / Saves / Learn usable | Not changed by this lane (`maybeOpenOpening`, `main.js` blank start untouched). Re-checked: screen-polish G1 PASS at HEAD (prompt and all three buttons usable after dismiss). See Regression. |
| 3·S1 | Step 1 prompt exactly "Check the stand numbers and select a tree.", no "living tree" anywhere in Step 1, plain-English DBH and Basal Area with the 40–55 m²/ha range | `note` explains Average DBH (average trunk width at chest height, about 1.3 m up) and Basal Area (how tightly packed the stand is; trunk cross-sections in one hectare added together), and keeps the 5 m / 10 m ruler. `why` gives the typical numbers: DBH climbs as released trees grow; an unthinned Sitka plantation often starts around 40–55 m²/ha or even higher, steps down safely at each thinning and creeps back up. `how` now says "click any tree". |
| 3·S5 | Competitor judgement | `note`: larger, closer main-canopy trees pressing into the upper crown, not small suppressed understorey stems. `how`: the crowding share (the panel's "CI share %") is a clue combining size and closeness, "not an order to cut #1". `why`: balance freeing the crown against wind shelter (avoid opening every side at once), keep valuable neighbours (strong straight stems, rare species, habitat trees), and "There is no single right tree." |
| 3·S9 | Prompt/how not duplicates, no forced Learn tab | prompt (judgement): "Judge whether Thinning 1 gave your Crop Trees enough room." note (what to look for): trunk/crown growth and the top-bar shift. how (mechanics): "Click one of your original Crop Trees on the map, then read the Then vs. Now table…". "Learn tab" removed. `showMe` (pane `learn`, `learn-then-now`) unchanged. |
| 4 | Targeted verification | `tests/tutorial-playtest-polish/` (below). |

## Verification run (exact commands)

The commands and results in this section are from the original run at `9bfccb79`. The Repair 1 rerun at `cc8201f2` is under
"Repair 1 (post-review)" below.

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

- Since Repair 1, G4 exercises the guard-refusal and transport branches and the in-card retry (Step 1), with injected
  answers. The Core-refusal, payload-budget, unsaved-progress and ≥3-rack lane-read-failure branches are still **not
  exercised** by a test. A fresh session has no unsaved progress and Core accepts the recipe. Those branches mirror the
  dialog's existing branches by inspection only. The Core-refusal branch renders the same retry as the guard branch,
  because the retry depends only on whether the starter woodland is loaded.
- The Step 1 card scrolls inside the tutorial dock at **both** 1920×1080 and 1280×720: the action buttons are below the
  dock's fold until the dock is scrolled (seen in `review/tutorial-start-1920x1080.png` and `-1280x720.png`). The dock
  height (`max-height: min(42vh, 24rem)`) comes from `multi.css`, which is outside the fence. The typical-number guidance
  was moved into "Why does this matter?" to limit this. The same applies to the retry and the transport note on a failed
  start: both can be reached by scrolling the dock, and the hit-tested click in G4 scrolls them into view.
- After an injected guard refusal followed by a transport loss, the earlier guard alert stays on screen next to the
  in-card transport note (`review/recovery-transport-*.png`). This matches the dialog path, which does not clear alerts
  when a new attempt starts either. A successful retry clears it.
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

## Repair 1 (post-review)

The independent review (`review/multi-2d-tutorial-content-intro-20261202-v1` @ `62660281`, Gemini 4 Neon High) returned
NEEDS CHANGES on `1ce9c1dd`. This repair is one bounded cycle by the same implementation role, in the same fence. Code
commit: `cc8201f2150f8b9bc4c8bfecf2c5a6da44576814`.

| # | Finding | Fix | Evidence |
|---|---|---|---|
| R1 | G1 false pass: `pageOk` accepted `layout !== 'other'`, which includes stacked layouts; `figInside` had no top-edge bound | `pageOk` now requires `p.layout === 'side-by-side'` (the only viewports run are 1920×1080 and 1280×720); `figInside` adds `f.y >= db.y - 1` | G1 PASS at both viewports, `layout=side-by-side` on all 3 pages |
| R2 | Read steps offered no retry after a failed quiet start (Step 1 `observe` and Step 2 `trees` showed only Continue); the handoff/comment claimed a retry in every case | `renderStepCard` computes `needsStarter = lesson.starter && !ui.starterLoading && !CHECKS.woodlandIsStarter(snapshot, …)`. Read steps then show the "different woodland" status and **Create the starter woodland** beside Continue. Action steps use the same condition (shared `starterButton()` helper) | G4(a): injected HTTP 409 guard on "Start Guided Tutorial" → Step 1 (`read`) shows the retry in the card; guard alert shown; no dialog |
| R3 | `useLaneReads` failure return skipped `queueRender()` | `if (frame.kind !== 'ok') { queueRender(); return; }` | Static only. Lesson 1 uses 2 racks, so this path is not reachable in the suite |
| R4 | Transport loss re-opened the Woodland Builder and re-posted automatically | `outcome.kind === 'transport'` now sets `ui.starterTransportLost` (part of the render key) and re-renders. The card shows a status note above the retry, and nothing is re-sent. The flag clears when a new attempt starts, and the note is shown only while the starter is not loaded. The unsaved-progress dialog fallback is unchanged. New chrome string `CHROME.starterTransport` in `curriculum.js` | G4(b): dropped connection (CDP `Fetch.failRequest`) on the retry → request count stays 2 after 2 s, note shown, no dialog. G4(c): retry with the server reachable → starter (2 racks, seed 20261130), retry and note gone |
| R5 | Comment and handoff described failure behaviour inaccurately | Rewrote the `createStarterQuietly` header comment and row 2·fail above | — |
| R6 | G2 did not assert starter identity | `g2ok` adds `after.racks === 2 && after.recipe?.seed === 20261130 && !after.retry` (the Step 1 card must not offer a retry after a successful start) | G2 PASS: `racks=2 (want 2), recipe seed=20261130 (want 20261130), retry offered=false` at both viewports |
| R7 | G3 `noLearnTab` omitted Step 9 `why` | Checks `[prompt, note, how, why]` | G3 PASS, `noLearnTab=ok` |
| R8 | `run-tutorial-polish.sh` tracked as `100644` (direct run → exit 126) | `git update-index --chmod=+x`; tracked as `100755` in `cc8201f2` | Fresh `git worktree add --detach` of `cc8201f2`: file is `-rwxrwxr-x`, direct invocation runs (it stops with exit 2, "build first", because the fresh worktree has no build; it does not fail with 126). The full run below was also invoked directly |
| R9 | Handoff said Step 1 dock scrolling happens only at 1280×720 | Corrected under "Known limitations": it happens at both viewports | `repair-1/review/tutorial-start-1920x1080.png` |

**New test phase.** The runner now starts a fresh server for each viewport **and** each phase: `main` (G1–G3, unchanged
apart from the hardening above) and `recovery` (G4, via `--phase recovery`). G4 uses CDP `Fetch` interception on
`api/multi/woodland/new` only, and it ignores exactly the one console/network entry that its own dropped connection
produces (`ERR_CONNECTION_REFUSED`). G4 runs in its own server session, so it cannot affect G2's measurement of a quiet
start from a fresh session. This takes the gate count from 6 to **8** (G1–G4 × 2 viewports).

**Mutant check.** With the pre-repair `runner.js` (from `1ce9c1dd`) restored and rebuilt, the suite gives G1–G3 PASS
but G4 FAIL at both viewports: "timed out waiting for Step 1 retry after an injected guard refusal". Afterwards the
repaired file was put back and rebuilt. Evidence: `repair-1/mutant-pre-repair-runner/run.log`.

### Repair 1 rerun (exact, at `cc8201f2`)

```bash
cd Tools/MultiRackSitkaP1Lab
dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental      # Build succeeded, 0 Warning(s), 0 Error(s)
node build/2d-gate/module-graph.mjs                                 # MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag
REVIEW_SHOTS=1 tests/tutorial-playtest-polish/run-tutorial-polish.sh /home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/repair-1
#   invoked directly (mode 100755) → exit 0, OVERALL PASS, 8/8 gates, run.log HEAD line cc8201f2, Chromium 156.0.8078.79, node v26.14.0
```

| Gate | 1920×1080 | 1280×720 |
|---|---|---|
| G1 | PASS. side-by-side ×3; SVG 534×193 / 534×362 / 534×225; dialog scroll = client; doc/body 1920×993 no overflow | PASS. side-by-side ×3; 534×193 / 534×279 / 534×225; doc/body 1280×633 no overflow |
| G2 | PASS. 58 frames, woodland-dialog open 0 / open-and-visible 0 / open changes 0; first crown frame 21 (546 ms); 288 crowns, racks 2, seed 20261130, retry offered false; errors/CSP/404-5xx 0 | PASS. 58 frames, 0/0/0; first crown frame 21 (571 ms); 288 crowns, racks 2, seed 20261130, retry false; 0 errors |
| G3 | PASS (all copy flags ok, Step 9 overlap 0.10, `noLearnTab` now includes `why`) | PASS (identical) |
| G4 | PASS. (a) 1 request, Step 1 `read` card shows retry, guard alert, no dialog; (b) 2 requests after 2 s, transport note shown, no dialog; (c) 3 requests, starter 2 racks / seed 20261130, retry and note gone. Dialog open frames 0/317. Errors 0 (1 injected ignored), CSP 0, 404/5xx 0 (1 injected ignored) | PASS. Same results; dialog open frames 0/305 |

Evidence: `/home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/repair-1/` (mode 700): `run.log`,
`tutorial-polish-summary-{1920x1080,1280x720}.json`, `tutorial-polish-recovery-{1920x1080,1280x720}.json`,
`dotnet-build.log`, `module-graph.log`, `intro-page{1,2}-with-illustration-1920x1080.png`, and
`review/{intro-page3,tutorial-start,recovery-guard-refusal,recovery-transport}-{1920x1080,1280x720}.png`, plus
`mutant-pre-repair-runner/` and `superseded-precommit/` (a pre-commit iteration run; not evidence for the final HEAD).
The two required screenshots at the evidence root are still present, and they are byte-identical (sha256) to the
Repair 1 captures. The intro is unchanged by this repair.

Fence after the repair: `git diff --name-only e2fcc768..HEAD` lists the same 6 paths, all inside the writable fence. There
are no new `.js` files under `tutorial/**`, and the protected paths are untouched (`git diff --quiet`). CR count is 0 in
all 6 files and there are no BOMs. The screen-polish suite was not rerun: Repair 1 does not touch the intro dismiss path,
`main.js` or that suite.

## Worker assessment

Ready for review: **Yes**, for a brief independent non-author delta re-check of `1ce9c1dd..cc8201f2` plus this handoff,
before G4 integration. Same-author self-review was not performed.

Recommended next step: delta re-check of Repair 1. Then, at integration time, the `main.js` Learn-start follow-up and the
spec copy update (unchanged from the original handoff).
