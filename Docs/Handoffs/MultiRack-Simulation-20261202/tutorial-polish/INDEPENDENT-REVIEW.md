# Independent Review — Lane A: 2D Tutorial Content, Illustrated 3-Page Intro & Smooth Start

## Review Identity & Scope

| Field | Value |
|---|---|
| Reviewer | Gemini 4 Neon (High), independent review sub-agent |
| Reviewer thread | `c79f1f0c-0496-4027-9c5e-2f8607046b48` (dispatched by coordinator thread `8ede674d-3126-4d0f-b064-1454cc4639a2`; independent of implementer) |
| Review worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-TutorialPolish-Review-20261202` |
| Review branch | `review/multi-2d-tutorial-content-intro-20261202-v1` |
| Reviewed branch | `feat/multi-2d-tutorial-content-intro-20261202-v1` |
| Reviewed feature HEAD | `1ce9c1dd00b04c952c27f57424d942437e241311` |
| Reviewed product HEAD | `9bfccb797b6a42a8633ff53a63f38dd5dfe7da03` |
| Pinned base / context commit | `e2fcc76812f2f82737c10a3c2844a719eaa9ec64` (`origin/integration/2d-sim`) |
| Read-only 3D reference | `origin/main` @ `bdeb6a324acaf4129c10fb0846faac8b64974360` (`specs/scenario-one-three-page-onboarding-v1/spec.md`, `production-copy.md`, `references/page-{1,2,3}-locked.png`) |
| Independent evidence directory | `/home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/independent-review/` (mode `700`) |
| Source edits made by reviewer | None (read-only on all source; only this review document added on the review branch) |

---

## Independent Verification Run

All commands were executed fresh inside `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-TutorialPolish-Review-20261202/Tools/MultiRackSitkaP1Lab` at reviewed HEAD `1ce9c1dd00b04c952c27f57424d942437e241311`:

1. **`.p0ref` integrity check**
   - Command: `(cd .p0ref && sha256sum -c SitkaLab.Core.dll.sha256)`
   - Result: **PASS** (`SitkaLab.Core.dll: OK`)
2. **Clean .NET build**
   - Command: `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental`
   - Result: **PASS** — `Build succeeded. 0 Warning(s), 0 Error(s)` (log: `independent-review/dotnet-build.log`)
3. **2D JS module graph gate**
   - Command: `node build/2d-gate/module-graph.mjs`
   - Result: **PASS** — `MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag` (log: `independent-review/module-graph.log`)
4. **Targeted tutorial-polish Playwright/CDP suite (direct execution attempt)**
   - Command: `REVIEW_SHOTS=1 tests/tutorial-playtest-polish/run-tutorial-polish.sh /home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/independent-review`
   - Result: **FAIL (exit 126: `Permission denied`)** — `run-tutorial-polish.sh` is tracked in Git as mode `100644` (not `100755`), and the shared repo has `core.filemode = false`.
5. **Targeted tutorial-polish suite (via `bash`)**
   - Command: `REVIEW_SHOTS=1 bash tests/tutorial-playtest-polish/run-tutorial-polish.sh /home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/independent-review`
   - Result: **OVERALL PASS — 6/6 gates** (`G1`–`G3` × `1920x1080` and `1280x720`, Chromium `156.0.8078.79`, Node `v26.14.0`; logs/JSON: `independent-review/run.log`, `tutorial-polish-summary-{1920x1080,1280x720}.json`):
     - `1920x1080`: `G1 PASS` (P1 `534x193`, 75 shapes; P2 `534x362`, 39 shapes; P3 `534x225`, 60 shapes; all `side-by-side`, dialog `1152x458/609/542`, zero scroll overflow on dialog/doc/body), `G2 PASS` (58 frames sampled, `openFrames=0`, `openVisibleFrames=0`, `openMutations=0`, first crown frame 21 / `582 ms`, loading note 18 frames, 288 crowns, 2 racks, `observe` step card, 0 console/CSP/404/5xx errors), `G3 PASS` (Step 1 exact prompt, no "living tree", DBH/BA + 40–55 range; Step 5 6/6; Step 9 Jaccard `0.10 < 0.35`, no "Learn tab").
     - `1280x720`: `G1 PASS` (P1 `534x193`, P2 `534x279`, P3 `534x225`, all `side-by-side`, dialog `1152x458/525/542`, zero scroll overflow on dialog/doc/body `1280x633`), `G2 PASS` (58 frames sampled, `0/0/0`, first crown frame 21 / `602 ms`, loading note 18 frames, 288 crowns, 2 racks, `observe` step card, 0 errors), `G3 PASS` (identical).
     - Engine figures observed: `Average DBH 20.17 cm` (`20.1677...`), `Basal Area 58.57 m²/ha` (`58.5743...`), `288` living trees.
6. **Screen-polish suite reproduction (for Req 2 dismiss check + pre-existing failure verification)**
   - Command: `bash tests/screen-polish-ui/run-screen-polish.sh /home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/independent-review/screen-polish-check`
   - Result: **OVERALL FAIL — 2 PASS / 4 FAIL** (matches implementer claim; log: `independent-review/screen-polish-check/run.log`):
     - `G1 Blank start + dismiss`: **PASS** at both `1920x1080` and `1280x720` (`crowns=0`, `rackParts=0`, `metrics=0`; after dismiss: prompt shown, `woodland-open`, `saves-open`, `learn-open` all usable).
     - `main` flow (`cannot click [data-tutorial-opening="guided"]`) and `learn` flow (`#inspector-toggle` and `[data-tutorial-start="01-reading-releasing"]` covered at centre): **FAIL ×4**, independently confirmed pre-existing at pinned base `e2fcc768` via `git show e2fcc768:Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js` and `tests/screen-polish-ui/drive-screen-polish.mjs` (both stem from commit `e247a22a`, which moved choices to Page 3 and bound `#learn-open` to re-open the modal intro whenever `progress.opening === null`).

### Screenshots Independently Inspected

- Implementer required captures:
  - `/home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/intro-page1-with-illustration-1920x1080.png`
  - `/home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/intro-page2-with-illustration-1920x1080.png`
- Implementer review extras & 3D locked references:
  - `/home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/review-run/review/intro-page3-{1920x1080,1280x720}.png`
  - `/home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/review-run/review/tutorial-start-{1920x1080,1280x720}.png`
  - `/home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/ref/page-{1,2,3}-locked.png`
- Reviewer independent captures (all visually inspected):
  - `/home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/independent-review/intro-page1-with-illustration-1920x1080.png`
  - `/home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/independent-review/intro-page2-with-illustration-1920x1080.png`
  - `/home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/independent-review/review/intro-page3-1920x1080.png`
  - `/home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/independent-review/review/intro-page3-1280x720.png`
  - `/home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/independent-review/review/tutorial-start-1920x1080.png`
  - `/home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/independent-review/review/tutorial-start-1280x720.png`

---

## Findings by Requirement

### Requirement 1 — Illustrated 3-Page Intro (Product: PASS; G1 Test Assertion: NEEDS FIX)

- **Visual & conceptual fidelity**: Confirmed visually across all 3 pages and against the locked 3D references.
  - Page 1 (`progressionArt`): bounded `<figure class="tutorial-intro-figure">` beside text; three stages (`Before` even-aged Sitka plantation → `Transformation` retained conifers, stumps, sunlit opening, young trees/seedlings → `Continuous cover` mixed-size conifers and broadleaves).
  - Page 2 (`cycleArt`): five numbered nodes on a ring (`1 Observe the stand`, `2 Retain and select`, `3 Create space and light`, `4 Regenerate and establish`, `5 Review and repeat`) with clockwise arc arrows, distinct node icons, clear non-overlapping labels, and `"Repeat over many years"` centred.
  - Page 3 (`transformationArt`): `Start: even-aged Sitka` → two-arc circular arrow (`Repeated selective management / over many years`) → `Long-term goal` showing Sitka, Oak, and Beech with a colour key, plus the three opening choices in one row and `Back` below.
- **Navigation, focus, overflow**: `"Page 1/2/3 of 3"`, Back/Next visibility, keyboard `Enter` (P1→P2), mouse clicks, and `focusIntro()` keeping focus inside `#tutorial-opening` all work as required. Zero overflow on dialog, `document.scrollingElement`, and `document.body` on both axes at `1920x1080` and `1280x720` (actual Chromium inner heights `993` and `633`).
- **CSP & accessibility**: Clean. Server sets `style-src 'self'` (`PlayerApi.cs:34`). Static diff scan confirms zero `<style>` tags and zero `style=""` attributes; all runtime layout sizing uses CSSOM (`applyStyle()` → `Object.assign(node.style, properties)`), defensively guarded when `node.style` is absent (`ui-smoke-multiarea.sh` stand-in). SVG elements use presentation attributes only, carry `aria-hidden="true"` and `focusable="false"`, and pair with visible `<figcaption class="small-note">` text (235 / 133 / 201 chars). Zero CSP errors in Chromium.
- **No forestry/financial arithmetic**: Confirmed. Math in `curriculum.js` is strictly SVG layout coordinates (`cos`/`sin`/`round1`).
- **Defect in G1 test gate**: See Test-Methodology Audit item 1 below (`p.layout !== 'other'` permits `'stacked'` to pass).

### Requirement 2 — Smooth Start & Silent Starter Creation (Happy Path: PASS; Refusal Recovery & Handoff Claim: NEEDS FIX)

- **Request-body & success-branch parity with `dialogs/woodland.js` (`submitNewWoodland`)**: Verified line-by-line against `dialogs/woodland.js:545–663` and `MultiApi.Woodland.cs:163–255`.
  - POST body fields (`fence`, `choice: 'custom'`, `presetId: null`, `recipe` with all 9 fields, `builder: null`, `economyEnabled`, `confirmDiscardUnsaved: false`, `jayAcornDispersal`, `nearbyOakWoodland: false`, `stormModel`, `standingDeadwood`, conditional `siteMoisture`) are **100% identical** to `createStarterWoodland()` → `submitNewWoodland(false)`.
  - Success branch mirrors `submitNewWoodland()` line-by-line (`resetSessionUiState`, `clearAlert`, `refreshMultiStandFrame` for ≥3 racks or `applyPayload(outcome.payload, false)`, `announce`, `hooks.refreshReviewPreview`, conditional `loadHistoryIndex` / `refreshStructure`).
  - Zero frames of `#woodland-dialog` observed across 58 sampled frames at both viewports; in-card `Setting up the tutorial woodland…` (`role="status"`) is shown while in flight (`#tutorial-dock` is revealed during blank start by `multi.css:1247`), and crowns appear in `582 ms` / `602 ms`.
  - Dismissing the intro without starting leaves the blank-start prompt and New / Saves / Learn controls usable (verified via `screen-polish-ui` G1 PASS).
  - Learn-menu Start (`main.js:550`) remains on `createStarterWoodland` as an out-of-fence integrator follow-up (permitted by packet).
- **Finding 2.1 (Material behavioural divergence & inaccurate handoff/comment claim — Refusal/guard/budget failure on Step 1)**:
  - `runner.js:465` and `IMPLEMENTATION-HANDOFF.md:51` both state: *"In every failure case the current woodland is kept and the step card still offers 'Create the starter woodland'."*
  - **Actual behaviour**: When a fresh player clicks `"Start Guided Tutorial"` on Page 3, `onOpeningChoice()` closes `#tutorial-opening`, sets `progress.opening = 'guided'`, starts Lesson 1 at Step 1 (`observe`, which is `kind: 'read'`), and calls `createStarterQuietly(lesson.starter)`. If `api/multi/woodland/new` returns a Core refusal, guard refusal, or payload-budget error, `#alert` displays the refusal (visible on blank start), **but `renderStepCard()` (`runner.js:353–371`) only renders `#tutorial-create-starter` ("Create the starter woodland") inside the `else` (`step.kind !== 'read'`) branch**. On Step 1 (`observe`) and Step 2 (`trees`), the step card displays only `"Continue"` — **no `"Create the starter woodland"` retry button is rendered** until the player clicks Continue twice to reach Step 3 (`crop`).
  - Compared with `dialogs/woodland.js` (where `#woodland-dialog` stayed open on refusal with its Create button immediately usable), the silent path removes the dialog without providing an immediate in-card retry button on Step 1/Step 2.
- **Finding 2.2 (Minor behavioural divergence — `outcome.kind === 'transport'`)**:
  - On `outcome.kind === 'transport'`, `runner.js:524–525` falls back to `await createStarterWoodland(starter)`, which opens `#woodland-dialog` and automatically re-attempts `GET options` → `POST preview` → `POST new` (whereas `dialogs/woodland.js:613` displays the transport error in `#woodland-status` without automatically retrying). Core's command fence prevents double-mutation if the initial POST actually succeeded, and if the server remains unreachable `openWoodlandDialog()` stops at `GET options` with a status error, so it does not silently fail — but the automatic retry diverges from `woodland.js` and should be noted accurately (or handled without silent re-POST).
- **Finding 2.3 (Minor edge case — `useLaneReads` refresh failure)**:
  - At `runner.js:507–508`, if a ≥3-rack starter returned `ok` and `refreshMultiStandFrame` then returned `frame.kind !== 'ok'`, the early `return` skips `queueRender()`, leaving the loading note unrefreshed until the next render. (Lesson 1 uses 2 racks, so unaffected today, but adding `queueRender()` before returning closes the gap.)

### Requirement 3 — Tutorial 1 Copy & D-030 Basal Area Judgment (PASS)

- **Step 1 (`observe`)**:
  - Exact prompt `"Check the stand numbers and select a tree."` in both the rendered step card and floating `#tutorial-prompt`.
  - Zero occurrences of `"living tree"` across `prompt`, `note`, `how`, and `why`.
  - `note` explains Average DBH (`average trunk width at chest height (about 1.3 m up)`) and Basal Area (`how tightly packed the stand is: the trunk cross-sections in one hectare added together`) and retains the `5 m / 10 m border ruler`.
  - `why` explains DBH climbing and Basal Area typical numbers (`"around 40–55 m²/ha or even higher"`, stepping down safely at each thinning and creeping back up).
- **Basal Area wording judgment (D-030 honesty vs engine `58.57 m²/ha`)**:
  - **Acceptable.** The starter woodland's top bar displays `BA 58.6 m²/ha` (`58.574... m²/ha`). Phrasing the general plantation benchmark as `"around 40–55 m²/ha or even higher"` keeps the requested 40–55 range while remaining truthful and non-contradictory alongside the live `58.6 m²/ha` readout (no false claim that the stand must sit inside 40–55, and no hardcoded engine value invented in JS).
  - **Owner decision needed?** Not blocking integration (the accepted requirement explicitly includes `"40-55 m2/ha unthinned, or even higher"`), though optional owner confirmation can be folded into the already-deferred `specs/multi-2d-tutorial-part1-v1` Appendix A.1 sync if the owner prefers a band such as `"40–60 m²/ha"`.
- **Step 5 (`mark`)**: Covers all six required points cleanly — main-canopy trees pressing into the upper crown vs suppressed understorey stems, crowding share (`CI share %`) as a clue combining size and closeness and `"not an order to cut #1"`, wind-shelter balance (`avoid opening every side of it at once`), retaining valuable neighbours (`strong straight stems, rare species and habitat trees`), and `"There is no single right tree."`
- **Step 9 (`compare1`)**: `prompt` (`"Judge whether Thinning 1 gave your Crop Trees enough room."`) and `how` (`"Click one of your original Crop Trees on the map, then read the Then vs. Now table, which sets its earlier trunk diameter, height and crown radius beside today's."`) are clearly distinct (Jaccard word overlap `0.10`), non-repetitive, contain zero `"Learn tab"` references across all four fields, and keep `Then vs. Now` and `showMe`.

### Requirement 4 — Targeted Test Suite & Fence (Fence: PASS; Suite Packaging & Assertions: NEEDS FIX)

---

## Test-Methodology Audit (`tests/tutorial-playtest-polish/`)

1. **G1 side-by-side false-pass risk (MATERIAL — `drive-tutorial-polish.mjs:245`)**:
   - `introPage()` computes `layout: sideBySide ? 'side-by-side' : stacked ? 'stacked' : 'other'`.
   - `pageOk()` then asserts **`p.layout !== 'other'`**, which **accepts `'stacked'`** as passing at both `1920x1080` and `1280x720`!
   - Although the current build actually renders `'side-by-side'` on all 3 pages at both viewports (verified in JSON data and screenshots), G1 would **false-pass** if a regression wrapped the illustration underneath the text at desktop resolutions. For `1920x1080` and `1280x720`, G1 must assert `p.layout === 'side-by-side'`.
   - Also minor: `figInside` (`line 232`) checks `f.x >= db.x && f.r <= db.r && f.b <= db.b + 1` without checking `f.y >= db.y - 1`.
2. **G1 zero-overflow assertion (`drive-tutorial-polish.mjs:233–247`)**: **Sound.** Checks `scrollWidth <= clientWidth + 1` and `scrollHeight <= clientHeight + 1` on `#tutorial-opening`, `document.scrollingElement`, and `document.body`, plus `dialogInViewport` (`db.x >= 0 && db.y >= 0 && db.r <= innerWidth && db.b <= innerHeight`). Note that `--window-size=1280,720` produces `innerHeight = 633` (even tighter than 720 px) and all 3 pages still pass with exact scroll = client equality.
3. **G2 flash probe (`START_PROBE`, `drive-tutorial-polish.mjs:171–207`, `308–346`)**: **Mostly sound, one hardening gap.**
   - Installed pre-document via `Page.addScriptToEvaluateOnNewDocument`, armed immediately before the hit-tested click on `[data-tutorial-opening="guided"]`.
   - Samples every `requestAnimationFrame` AND attaches a `MutationObserver` on `#woodland-dialog` `open` attribute, checking both `wd.open` and `shown(wd)` (`isConnected`, non-zero bounding rect `>= 1x1`, ancestor chain `display !== 'none'`, `visibility !== 'hidden'`, `opacity !== '0'`). A visible dialog flash across any async round trip cannot slip between samples.
   - Waits for rendered crowns, `#learn-step [data-tutorial-step]`, non-busy state, plus `600 ms` settle, and verifies 0 console/page/CSP/404/5xx errors.
   - **Minor false-pass hardening gap**: `g2ok` (`lines 337–339`) checks `after.crowns > 0 && after.step === 'observe'` without asserting starter woodland identity (`after.racks === 2 && after.recipe && after.recipe.seed === 20261130`), even though `after.recipe` is already collected in the JSON summary.
   - Note: `drive-tutorial-polish.mjs` does not test the Req 2 dismiss path itself (the handoff relies on `screen-polish-ui` G1, which was independently verified PASS).
4. **G3 copy check (`drive-tutorial-polish.mjs:302–386`)**: **Sound.**
   - Reads Step 1 from the live rendered step card DOM and `#tutorial-prompt` and cross-checks against the served `01-reading-releasing.js` module; reads Steps 5 and 9 from the live served lesson module via dynamic `import()`.
   - Duplicate check combines inequality, non-containment, and Jaccard similarity `< 0.35` on >2-char lowercase tokens (measured `0.10`), which is meaningful.
   - Minor: `noLearnTab` (`line 377`) checks `[c9s.prompt, c9s.note, c9s.how]` without `c9s.why` (verified clean by inspection).
5. **Runner file mode (`run-tutorial-polish.sh`)**: Committed as `100644` instead of `100755`, so running the documented command `tests/tutorial-playtest-polish/run-tutorial-polish.sh <dir>` fails with `Permission denied` on a fresh worktree (`core.filemode = false`).

---

## Fence Audit

- `git diff --name-status e2fcc76812f2f82737c10a3c2844a719eaa9ec64..1ce9c1dd00b04c952c27f57424d942437e241311`:
  - `A Docs/Handoffs/MultiRack-Simulation-20261202/tutorial-polish/IMPLEMENTATION-HANDOFF.md`
  - `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js`
  - `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js`
  - `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js`
  - `A Tools/MultiRackSitkaP1Lab/tests/tutorial-playtest-polish/drive-tutorial-polish.mjs`
  - `A Tools/MultiRackSitkaP1Lab/tests/tutorial-playtest-polish/run-tutorial-polish.sh`
- Writable areas only: **PASS (FENCE-OK)**.
- No new `.js` under `tutorial/**`: **PASS** (`0` added).
- `git diff --quiet` across `multi.html`, `multi.css`, `main.js`, `store.js`, `panels/`, `dialogs/`, `map/`, `src/Core/`, `src/Ui/wwwroot/`, `specs/`, `Assets/`, `Packages/`, `ProjectSettings/`: **PASS (untouched)**.
- CRLF / CR / BOM audit across all 6 changed files: **PASS** (`0` CRLF, `0` CR, `False` BOM on all 6 files).
- Binary assets added to repo: **None**.

---

## Handoff-Accuracy Audit

| Handoff claim | Independent verification result |
|---|---|
| `dotnet build` 0W/0E, `module-graph.mjs` PASS 26 modules, `tutorial-polish` 6/6 gates PASS | **Confirmed** (with `bash` invocation for the shell runner). |
| `tests/tutorial-playtest-polish/run-tutorial-polish.sh <dir>` works directly | **Inaccurate on fresh checkout**: mode is `100644`, failing with exit 126 (`Permission denied`) unless invoked via `bash` or committed with `100755`. |
| Line 51: *"In every failure case the current woodland is kept and the step card still offers 'Create the starter woodland'."* | **Inaccurate**: untrue on Step 1 (`observe`, `kind: 'read'`) and Step 2 (`trees`, `kind: 'read'`), where `renderStepCard()` does not render `#tutorial-create-starter`. |
| Line 154: *"At 1280×720 the Step 1 card scrolls inside the tutorial dock because the note is longer."* | **Partially inaccurate**: visual inspection of `tutorial-start-1920x1080.png` shows Step 1 also scrolls inside `#tutorial-dock` at `1920×1080` (action buttons below the dock fold until scrolled; dock `max-height: min(42vh, 24rem)` is in fenced `multi.css`). |
| Screen-polish `OVERALL FAIL 2 PASS / 4 FAIL` is pre-existing at `e2fcc768` | **Confirmed**: independently reproduced and traced directly to commit `e247a22a` in `e2fcc768:runner.js` vs `drive-screen-polish.mjs`. |

---

## Limitations

- Failure branches of `createStarterQuietly()` (Core refusal, guard refusal, payload budget, unsaved progress, transport drop) and the Step-3 `#tutorial-create-starter` button click were audited statically by code inspection rather than exercised against fault-injected server responses.
- Unity Editor, Core/Save sweeps, `selftest.sh`, and legacy smoke scripts were not run (outside Lane A scope).

---

```text
INTEGRATION DECISION
Status: NEEDS CHANGES
Gate: G2 / G3 (Acceptance & Measurement Integrity — Lane A 2D tutorial content, 3-page intro, smooth start)
Reviewed branch: feat/multi-2d-tutorial-content-intro-20261202-v1
Reviewed HEAD: 1ce9c1dd00b04c952c27f57424d942437e241311
Context commit: e2fcc76812f2f82737c10a3c2844a719eaa9ec64
SPEC ID / STATUS: N/A (PACKET ONLY)
Reasons:
- False-pass risk in G1 (tests/tutorial-playtest-polish/drive-tutorial-polish.mjs:245): pageOk checks `p.layout !== 'other'`, which permits a stacked/wrapped layout to pass at 1920x1080 and 1280x720 instead of enforcing side-by-side placement alongside the text (and `figInside` omits the top-edge bound `f.y >= db.y - 1`).
- Behavioural divergence and inaccurate handoff/comment claim on silent starter-create failures (src/Ui/multi/tutorial/runner.js:353-371, 465; IMPLEMENTATION-HANDOFF.md:51): on a Core refusal, guard refusal, or budget error triggered from Page 3 ("Start Guided Tutorial"), the dialog is closed and Step 1 (`observe`, `kind: 'read'`) is active, but `renderStepCard()` only renders `#tutorial-create-starter` ("Create the starter woodland") on `kind: 'action'` steps — leaving no in-card retry button on Step 1/Step 2 despite the handoff claiming it is offered in every failure case. (Minor related gaps: `runner.js:508` skips `queueRender()` on `useLaneReads` failure; `runner.js:524-525` auto-retries via `createStarterWoodland()` on transport loss rather than stopping with an error status as `dialogs/woodland.js:613` does.)
- Reproducibility / handoff inaccuracies: `tests/tutorial-playtest-polish/run-tutorial-polish.sh` is tracked as mode `100644` (not `100755`), so the documented command fails with `Permission denied` on a fresh worktree; IMPLEMENTATION-HANDOFF.md:154 also states Step 1 dock scrolling occurs at 1280x720 when screenshots show it occurs at both 1920x1080 and 1280x720.
Required fixes / remaining gates:
- In `tests/tutorial-playtest-polish/drive-tutorial-polish.mjs`: require `p.layout === 'side-by-side'` in G1 `pageOk` (and add `f.y >= db.y - 1` to `figInside`); harden G2 `g2ok` to assert starter woodland identity (`after.racks === 2 && after.recipe?.seed === 20261130`) and include `c9s.why` in G3 `noLearnTab`.
- In `src/Ui/multi/tutorial/runner.js`: render `#tutorial-create-starter` ("Create the starter woodland") on `kind: 'read'` steps as well whenever `lesson.starter && !ui.starterLoading && !CHECKS.woodlandIsStarter(snapshot, { starter: lesson.starter })` (so a silent-start refusal/guard/budget failure from Page 3 genuinely provides an immediate in-card retry on Step 1); call `queueRender()` before returning at line 508 on `useLaneReads` failure; align or accurately document transport-error fallback semantics.
- Commit `tests/tutorial-playtest-polish/run-tutorial-polish.sh` with executable mode `100755` (`git update-index --chmod=+x`), update `IMPLEMENTATION-HANDOFF.md` (Step 1 dock scrolling at both viewports; accurate failure/transport description), rerun `dotnet build`, `module-graph.mjs`, and `run-tutorial-polish.sh`, and return for a brief re-check before G4 integration.
Integration target: integration/2d-sim (NOT merged here)
Integrated HEAD: not integrated
Post-integration verification:
- Re-run `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental`, `node build/2d-gate/module-graph.mjs`, and `tests/tutorial-playtest-polish/run-tutorial-polish.sh` on integrated HEAD.
- Integrator follow-ups outside Lane A fence: route `main.js:550` (`startLessonWoodland`) through the quiet starter-create path; update `tests/screen-polish-ui/drive-screen-polish.mjs` for the 3-page intro and `#learn-open` behaviour; sync `specs/multi-2d-tutorial-part1-v1` (Appendix A.1 / §5.2) with the updated Tutorial 1 copy and intro illustrations (and confirm Basal Area wording if owner wants an alternate range).
SPEC CONFORMANCE: N/A
```
