# Implementation handoff — CCF-2D-UI-REDESIGN-20261202 (Lane E)

**Status: IMPLEMENTED · VERIFIED FOR FEATURE SCOPE (builder-run checks only) · NOT INTEGRATED · OWNER ACCEPTANCE PENDING.**
No merge was performed. No PR, review branch or other ref was created. Independent review has not happened yet.

| Item | Value |
|---|---|
| Task | CCF-2D-UI-REDESIGN-20261202 — spacious Work Plan overlay, graphical History / Then vs. Now, natural Option E deadwood |
| Builder | Claude Opus 5.5 (`claude-opus-5-5`), single writable session, no child agents |
| Worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UIRedesign-20261202` |
| Branch | `feat/multi-2d-ui-redesign-20261202-v1` (only ref pushed) |
| Base | `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` (`origin/integration/2d-sim`) |
| Commits | `27e07940` lane admission · `f4a692cc` spec quartet · `ac028d76` implementation + targeted tests · `00a34c33` first handoff (reviewed: NEEDS CHANGES) · `526a7196` Repair 1 (findings F-001..F-006) · the Repair 1 handoff commit (its SHA is reported to the coordinator; a file cannot contain its own commit SHA) |
| Verified source commit | `526a7196` after Repair 1 (see the Repair 1 section; the original sections below describe `ac028d76`) |
| Specification | `specs/multi-2d-ui-redesign-v1/` (spec, plan, tasks, checklists/requirements) |
| Approval recorded | "Owner-approved via orchestration dispatch 2026-12-02; approval covers R1–R15 as dispatched. Not a signature." |

Approval note: packet §4 says the builder must not mark the quartet APPROVED on the owner's behalf. The dispatch prompt recorded an
explicit owner approval and authorised the APPROVED marking on that basis. The spec says so in its header. It is not an owner signature,
and owner acceptance of this implementation is still pending.

## Repair 1 — review findings (independent review of `00a34c33`, Gemini 4 Neon, NEEDS CHANGES)

Status after Repair 1: IMPLEMENTED · VERIFIED FOR FEATURE SCOPE (builder-run checks only) · **NOT INTEGRATED · OWNER ACCEPTANCE
PENDING**. No merge, PR or review-branch edit. The review branch was only read. Repair commit `526a7196`. The changed-file set is still
the same 20 files against `19a35db0` (this handoff included); no protected or read-only path; spec requirements unchanged.

| Finding | What changed | Where (at `526a7196`) | New assertion | Re-run result |
|---|---|---|---|---|
| F-001 MAJOR — 1280×720 rack tables overflowed their cards by 33 px | Shorter headers: "DBH cm", and the Remove column header is a screen-reader-only "Remove" (visible header empty). Each Remove button keeps its full accessible name "Remove from Work Plan: R1-113" (`aria-label`, unchanged). Overlay width unchanged (82 %). | `src/Ui/multi/panels/work-plan.js:121-125` | Gate **F001**: for every rack card, card `scrollWidth ≤ clientWidth`, table `scrollWidth ≤` card `clientWidth`, every header cell and every `[data-remove]` fully inside the card rect, all 7 Remove labels match the full name (`drive-ui-redesign.mjs:154-168`). | PASS at both viewports: 1280×720 cards 484/484 (scroll/client), 1920×1080 746/746. |
| F-002 MAJOR — no initial focus on tab click; Tab escaped the aria-modal overlay (to `#advance`, …) | Opening the overlay from any control focuses `#plan-heading`. While open, every Tab/Shift+Tab is handled explicitly: focus cycles (and wraps) through the visible focusable controls of `#pane-plan`, plus the floating tutorial card when a lesson runs and an open explanation popover. Nothing behind the backdrop is reachable. Escape precedence and "never mutate" unchanged; focus returns to the opener on close. Tutorial highlighting on the real `#approve`/`#execute` is untouched. | `work-plan.js:963-1023` (`planFocusables`, `trapPlanFocus`, `focusPlanHeading`, `showPane`); `main.js:1546-1547` | Gate **F002**: tab click → focus `#plan-heading` inside the overlay; 70 Tab + 25 Shift+Tab never leave it; reaches Close and Approve; Escape closes, plan snapshot unchanged, focus back on the tab (`:246-272`). Gate **F002-tut**: with lesson 1 running, 60 Tabs stay in overlay + card, the card is reached, Approve keeps the gold highlight (`:604-614`). | PASS at both viewports. |
| F-003 MAJOR — R8-d never raced; CONSOLE filtered 409s | Harness only (production guard unchanged). R8-d: on a fresh page (no cached series), request A (Year 16) is answered by the server at once (HTTP 200) but delivered 3 s late. Meanwhile the year really advances and the page re-reads, so request B (Year 17) arrives first; A arrives last and must be discarded. Console/network: every entry is recorded verbatim with its timestamp. Deliberate probes run inside named windows (kind `409` for R3-c/R8-b, kind `abort` for the F-005 tests). Entries are classified EXPECTED (409 or test abort) or UNEXPECTED; only unexpected entries fail. `queueFells` no longer re-proposes already planned trees: the old 409 filter had been hiding that kind of harness refusal. | `drive-ui-redesign.mjs:18-29, 36-41, 460-499, 816-830` | **R8-d**: ≥ 2 requests, resolve order puts A last, A is HTTP 200 with `endYear` 16, the drawer still shows "Year 0 to Year 17" and the stored series ends at 17. **CONSOLE/NETWORK**: unexpected = 0, with expected counts reported by kind. | PASS at both viewports: resolve order `[2,1]`, stale A = HTTP 200, endYear 16, heading Year 0–17. Each viewport: console total 4 = EXPECTED 409 ×2 (R3-c stale projection fence, R8-b foreign timeline fence) + EXPECTED test-abort ×2 (F005-a, F005-b), UNEXPECTED 0; network total 4, all expected, UNEXPECTED 0. |
| F-004 MINOR — snag read as a regular 6-spoke asterisk | `#ccf-standing-dead` redrawn: 5 kinked limbs at unequal angles (gaps 55°/81°/65°/95°/65°), clearly unequal lengths (92/48/78/35/62 viewBox units), uneven thickness (4.5–8), 3 short broken stubs, twigs, sparse lichen. `#ccf-snag-stem` kept. Reach still ≤ 100 units in the same viewBox, so the map footprint (stem + min(0.75 m, 0.6 × crown)) is unchanged and remains smaller than the former crown. | `src/Ui/multi/multi.html:222-252` | Gate **F004**: 3–6 limbs, ≥ 2 stubs, angular-gap spread ≥ 25°, max/min limb length ≥ 1.8, max length ≤ 100 (`:717-728`); R14-a (snag reach < crown radius) still passes. | PASS (gap spread 40°, length ratio 2.6). Zoom crops: `1920x1080-deadwood-snag-detail.png` (86 px footprint), `1280x720-deadwood-snag-detail.png` (51 px). |
| F-005 MINOR — failed projection/timeline read stuck until state changed | On failure the cached key is cleared, so a reopen retries. A per-key failure mark stops automatic re-requests on later renders (the first repair attempt showed that clearing alone caused a re-render retry storm: ~1,300 aborted timeline requests). Reopening the plan / History clears the mark. The stale/revision discard guard is unchanged. | `work-plan.js:155-176, 1006-1008`; `time-history.js:219-241, 199-201`; `store.js` (two fields + reset) | Gates **F005-a** (projection) and **F005-b** (timeline): the read is aborted → "Projection unavailable" / "Charts unavailable"; close + reopen with no state change → current again; at most 2 aborted requests (no storm) (`:273-293, 500-519`). | PASS at both viewports: 1 aborted request each, retried successfully on reopen. |
| F-006 NIT — unused deadwood picture fetched; legacy `#ccf-log` fallback | `icons/deadwood.png` removed from the renderer's art list (the server route and embedded file are untouched). The `#ccf-log` symbol was removed. The unavailable-dimensions fallback now draws a schematic Option E stem (`fallenStemNodes`) at the earlier ~26 × 7 px screen footprint, still marked `data-stem-dims="unavailable"`. Real records are unchanged (they never used `#ccf-log`). | `renderer-svg.js` art list and `buildDeadwoodNodes` fallback; `multi.html` (symbol removed) | Gate **F006**: 0 requests for `icons/deadwood.png`, no `#ccf-log` element or reference, no `#ccf-deadwood` symbol (`:729-734`). | PASS at both viewports. 0 unavailable-dims fallbacks occurred, so the fallback drawing is verified by inspection only. |

### Repair 1 re-run evidence (all on `526a7196`)

| Gate | Command / method | Result |
|---|---|---|
| Release build (clean) | `build.sh Release clean` → `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --nologo --disable-build-servers --no-incremental` after removing `src/Ui/bin/Release` and `src/Ui/obj/Release` (SDK 8.0.134) | PASS, 0 warnings / 0 errors |
| Debug build (clean) | same with `-c Debug` | PASS, 0 warnings / 0 errors |
| Module graph | `node build/2d-gate/module-graph.mjs <out>` from the lab root (node v26.14.0); `build/` unchanged vs base | PASS (26 modules, acyclic) |
| File fence | `git diff --name-status 19a35db0` classified against packet §5 | PASS — the same 20 files, all in fence; no protected or read-only path; no untracked files |
| Protected paths / wwwroot | `protected-paths.txt` rules; wwwroot tree `dabdbd7f…` | PASS |
| Frozen anchors | `frozen-anchors.json` source pins at HEAD = base = pinned | PASS for anchors 1–6 and 8; anchors 7 and 9 (runtime) not re-run, no Core change |
| Browser matrix | `tests/ui-redesign/run-ui-redesign.sh <evidence>` with Playwright 1.65.2 + Chrome for Testing 159.0.8154.6, all four phases, 1920×1080 and 1280×720 | **122 PASS / 0 FAIL** = the 108 previous gate lines (all still passing; R8-d rewritten in place as a genuine race, CONSOLE/NETWORK now classified) + 14 new lines (7 new gates × 2 viewports: F001, F002, F002-tut, F004, F005-a, F005-b, F006) |

Evidence folder (outside the repository): `/home/jer/.ccf-orch/tasks/CCF-2D-UI-REDESIGN-20261202/evidence/repair1-526a7196/`
(`run.log`, `summary-1920x1080.json`, `summary-1280x720.json`, 30 PNG files including `1280x720-plan-overlay-14-pending.png` and
`{1920x1080,1280x720}-deadwood-snag-detail.png`).

### Still not verified after Repair 1

- Screen readers and real assistive technology (the focus trap is checked with keyboard events in Chromium only).
- The F-006 unavailable-dimensions fallback drawing (0 occurrences); `CompleteBreakdown` deadwood at runtime (0 occurrences by Year 20).
- Legacy browser suites, `selftest.sh`, full `2d-gate.sh`, Unity, Core.Tests, Phase1.Save.Tests, runtime anchors 7/9: NOT RUN (as before).
- Owner visual acceptance of the redrawn snag and the overlay; a fresh independent re-review of `526a7196` is pending.

## Amendment — authentic intro art (scope amendment after Round-2 approval)

Status: IMPLEMENTED · VERIFIED FOR FEATURE SCOPE (builder-run checks only) · **NOT INTEGRATED · OWNER ACCEPTANCE PENDING**. This
change was made after the Round-2 review of `fa37f50f`; it is **not covered by that review**. Commit `95d97b2b`.

**Authorisation:** for this change only, the coordinator made `src/Ui/multi/tutorial/curriculum.js` writable and authorised image
EmbeddedResources and image routes. It also authorised the G1 update in `tests/tutorial-playtest-polish/drive-tutorial-polish.mjs`.
Everything else stayed protected; `PlayerApi.cs` and `build/2d-gate/**` are unchanged.

**Asset source.** The runtime onboarding images from `origin/main:Assets/ForestPrototype/UI/Resources/Onboarding/page-N.png`, copied
byte-for-byte to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/assets/intro/page-N.png`. The Git blob IDs are identical to
`origin/main`.

| File | Bytes | Size | SHA-256 | Git blob |
|---|---|---|---|---|
| page-1.png (progression) | 1,100,061 | 1672×941 PNG | `b775eb9515dbb4a8e0916359e3f15f3ecb36701e70ddc33e832a2fece21b01ec` | `a0b6fdf6…` |
| page-2.png (cycle) | 1,052,980 | 1672×941 PNG | `95ccacdf87039b48a4e2cf8705e7da9d26c72a82ad0a1ee193b0cf286022c8ee` | `a44e5f4a…` |
| page-3.png (transformation) | 869,128 | 1672×941 PNG | `83596a3d02b4a15f88e73d18587dea95cd5e39c86e4906c73502b8db7c488168` | `5660933c…` |

About 3.0 MB in total, committed as normal Git objects (no LFS).

**Serving.** Three `EmbeddedResource` items in `SitkaP1.Ui.csproj` (logical names `SitkaP1.Ui.multi.tutorial.assets.intro.page-N.png`).
Three explicit entries were added to the existing `MultiArtAssets` table in `MultiRoutes.cs` (`multi/tutorial/assets/intro/page-N.png`),
served as `image/png` by the existing `WriteAssetAsync`. Checked with curl against a disposable server: each returns `200`,
`Content-Type: image/png`, byte-identical (same SHA-256). The directory path and an unknown `page-4.png` return 404. There is no
static-file middleware, directory route, wwwroot change or new JS module (module graph still 26 modules).

**CSP constraint (why data URLs).** The page policy in `PlayerApi.cs` is `img-src data:` only, and that string is pinned three times in
the protected `build/2d-gate/s0a-multi-asset-identity.json`. A first attempt with `<img src="multi/tutorial/...">` was blocked in
Chromium (`naturalWidth` 0; 6 CSP violations per viewport in the main phase; evidence `.../evidence/amend-csp-probe/`). The coordinator
chose Option A: data URLs created at runtime, the same pattern the map's crown and icon art already uses. The policy was not widened.

**SVG removal and loader** (`src/Ui/multi/tutorial/curriculum.js`):
- The entire programmatic illustration generator is deleted: the ART palette, the tree/seedling/stump/ground/arrow/arc builders, the
  cycle diagram and the panel compositions. The `svg` import is removed. `applyStyle`, `INTRO_PAGES`, `OPENING_CHOICES`, the lesson
  helpers and the menu are kept.
- `renderIntroIllustration(page)` returns the same `figure[data-intro-figure]` with
  `<img data-intro-art="progression|cycle|transformation" alt="" aria-hidden="true" decoding="async" width="1672" height="941">`
  and the unchanged figcaption. Titles and captions are unchanged.
- Each picture is fetched at most once per page session (`fetch` → `FileReader.readAsDataURL`, which must yield
  `data:image/png;base64,…`) and cached. All three are requested when the first intro page renders, so Next and Back never re-fetch.
  The `<img>` never has an http(s) `src`, and no image bytes are in source.
- While loading, the width/height attributes reserve the box (neutral `--panel-3` background, no `src`, so no broken-image icon and no
  layout jump). A failed fetch hides the image and shows the caption plus a truthful "Illustration unavailable" note; nothing synthetic
  is substituted. A DOM without `fetch`/`FileReader` (the smoke-test stand-in) keeps the loading box.

**Layout.** The two columns stay side by side (existing `.tutorial-intro-columns` flex). Image CSS via CSSOM: `width 100%`,
`height auto`, `max-width 100%`, `max-height min(38vh, 26rem)` (was 44vh), `object-fit contain`. The figure's flex share changed from
`1 1 22rem` to `0.7 1 18rem` so the text column (page 2's five-step list is the tallest content) fits. At 1280×720 the first attempt
overflowed the dialog on page 2 (scrollHeight 556 vs clientHeight 543); it is now zero on every page at both viewports (for example,
1280×720 page 2: 464/464).

**Test change** (`tests/tutorial-playtest-polish/drive-tutorial-polish.mjs`, G1 only). The `svg[data-intro-art]` / shape-count check is
replaced. G1 now:
- waits, bounded to 15 s, until `img[data-intro-art]` is complete with natural size ≥ 1000×500 (or an unavailable note appears, which
  fails);
- requires `src` to start with `data:image/png;base64,`, with a decoded byte count equal to that page's PNG (1,100,061 / 1,052,980 /
  869,128);
- requires the matching `page-N.png` route to be fetched exactly once with HTTP 200 (Resource Timing `responseStatus`), computed
  `object-fit: contain`, `data-intro-state="ready"`, and zero `svg`/`rect`/`polygon`/`path`/`canvas` in the figure;
- fails on any console/page error, CSP violation, or 404/5xx/failed load during the intro.

All existing checks are kept: rendered size, aria-hidden, caption length and visibility, side-by-side layout, figure inside the dialog,
dialog inside the viewport, no dialog/document/body overflow, focus inside, navigation, choices, titles and the counter. G2–G4 are
unchanged.

**Results (on `95d97b2b`):**

| Check | Command | Result |
|---|---|---|
| Build | `export DOTNET_ROOT="$HOME/.dotnet"; ~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental` (SDK 8.0.134) | PASS, 0 warnings / 0 errors |
| Module graph | `node build/2d-gate/module-graph.mjs` (node v26.14.0) | PASS, 26 modules, acyclic; `build/` unchanged |
| Tutorial-polish suite | `REVIEW_SHOTS=1 EDGE=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome DOTNET=~/.dotnet/dotnet tests/tutorial-playtest-polish/run-tutorial-polish.sh /home/jer/Development/CCF-Onboarding-Art-Preview/repaired-screens` | **PASS at 1920×1080 and 1280×720**: G1, G2, G3 (main) and G4 (recovery). Intro: 0 console errors, 0 CSP, 0 404/5xx. Each page-N.png fetched once, HTTP 200, per viewport |
| ui-redesign suite (intro pages changed) | `tests/ui-redesign/run-ui-redesign.sh <evidence>` | **122 PASS / 0 FAIL**, no regression; P4 three-page intro intact; CONSOLE/NETWORK 0 unexpected. Evidence `/home/jer/.ccf-orch/tasks/CCF-2D-UI-REDESIGN-20261202/evidence/amend-intro-art-95d97b2b/` |
| Protected paths | `protected-paths.txt` rules; wwwroot tree; frozen-anchor source pins | PASS; anchors unchanged |
| File fence | `git diff --name-status 19a35db0` | 26 files: the earlier 20 plus the 6 amendment files (csproj, curriculum.js, 3 PNGs, tutorial-polish driver), all authorised by the amendment. No protected or still-read-only path |

**Screenshots** (outside the repository): `/home/jer/Development/CCF-Onboarding-Art-Preview/repaired-screens/` contains
`page1-1920x1080.png`, `page2-1920x1080.png`, `page3-1920x1080.png`, `page3-1280x720.png`. These are copies of the suite's own
`intro-page1/2-with-illustration-1920x1080.png` and `review/intro-page3-*.png`, which are kept along with the suite's run.log, JSON
summaries and review captures.

**Deviations:**
1. The preview folder `/home/jer/Development/CCF-Onboarding-Art-Preview/` did not exist (coordinator-reported). The images were taken
   from `origin/main` instead, and sizes and SHA-256 match the owner's quoted values. The `repaired-screens` evidence folder was created
   for this run.
2. The **runtime** images were used, not `specs/.../references/*-approved.png` (those are Unity Editor screenshots with editor chrome
   and baked UI text).
3. The page-3 title is kept from the repository copy, "What happens in this woodland", as instructed.
4. Data URLs are used for the CSP reason above.

**Not verified / for the owner:**
- The runtime images contain large empty dark panels where Unity draws its UI text at runtime (most visible on pages 1 and 2). In the
  web dialog the text sits beside the picture instead, so the panels appear empty. This is the authentic asset, unmodified; whether to
  crop or use different art is an owner decision.
- Screen readers: not tested.
- The "Illustration unavailable" failure path was not exercised in a browser run (code-checked).
- Older suites, `selftest.sh`, full 2d-gate and Unity: not run.
- No independent review of this amendment yet.

## Changed files (20 against `19a35db0`)

| # | Path | Kind |
|---|---|---|
| 1 | `Docs/Handoffs/MultiRack-Simulation-20261202/ui-redesign/LANE-ADMISSION.md` | doc (coordinator terms) |
| 2 | `Docs/Handoffs/MultiRack-Simulation-20261202/ui-redesign/IMPLEMENTATION-HANDOFF.md` | doc (this file) |
| 3–6 | `specs/multi-2d-ui-redesign-v1/{spec.md,plan.md,tasks.md,checklists/requirements.md}` | spec |
| 7 | `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.History.cs` | read-only projections (+ DTOs) |
| 8 | `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs` | 2 read-only POST API routes |
| 9 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js` | `readOnlyPost` helper |
| 10 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` | overlay wiring, Escape layer, History clicks, MapFrame stem fields |
| 11 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/contract.js` | documents new read-only frame fields |
| 12 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js` | Option E deadwood geometry, `dressSnag` removed |
| 13 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` | overlay, metrics, tables, charts, bars, deadwood (no trailing LF kept) |
| 14 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` | `#pane-plan` restructure (IDs kept), backdrop, History button, Option E symbols |
| 15 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/time-history.js` | timeline loader, overview charts, year breakdown |
| 16 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js` | compact rows, metrics, projection, commitment bar, overlay state |
| 17 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js` | presentation state fields + reset |
| 18 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js` | graphical Then vs. Now, optional genuine competition |
| 19 | `Tools/MultiRackSitkaP1Lab/tests/ui-redesign/drive-ui-redesign.mjs` | targeted Playwright driver |
| 20 | `Tools/MultiRackSitkaP1Lab/tests/ui-redesign/run-ui-redesign.sh` | runner (server start/stop, both viewports) |

`MultiApi.View.cs` (in the fence) was not changed. No new JS module, static asset route, EmbeddedResource, hook slot or package.

## Requirement results

Evidence IDs refer to gate lines in `run.log` of the final matrix (below). Every browser gate passed at both 1920×1080 and 1280×720.

| Req | Status | Evidence / notes |
|---|---|---|
| R1 Spacious overlay | VERIFIED FOR FEATURE SCOPE | R1-a 82.0 % width centred, dimmed backdrop; R1-b 14 rows / 2 racks visible, no covered Remove; R1-c 6 metrics + commitment bar on screen; R1-d all 10 IDs exactly once; R1-e backdrop takes map clicks. Same `#pane-plan` node, no second mount. With a lesson card on screen the overlay starts right of the card (R6-c), a documented adaptation. At 1280×720 the body scrolls only for notes/receipt below the tables. |
| R2 Compact summary | VERIFIED FOR FEATURE SCOPE | R2-a metrics equal engine display strings; R2-b minimum-fee note follows `minimumJobFloorApplied` and shows `economy.minimumHarvestFloorDisplay` (€2,500.00 in the run); R2-c Money Off shows "Not quoted", no €0. Labour, materials, retained timber, assortments and affordability issues stay in the existing quote panel inside "Quote details"; an ineligible quote's verdict is also shown in the commitment bar. |
| R3 Projected basal area | VERIFIED FOR FEATURE SCOPE | R3-a page = `POST api/multi/plan/projection` (58.6 → 54.2 m²/ha for 14 trees); R3-b no revision/year change; R3-c stale fence 409; R4-c projection updates after Remove. Uses `WoodlandStandSummaries.Compute` (total-area denominator) and `WorkRules.Summarize`; approved set when approved, else pending. "Projection unavailable" while loading, stale or refused. |
| R4 Grouped rows | VERIFIED FOR FEATURE SCOPE | R4-a disposition click → server `economy/disposition`, quote refreshed; R4-b row = label, species, DBH, disposition, executor, Remove; R4-c Remove; R4-d Prune row kept beside Fell rows. Visible disposition words are short (Sell / Keep / Deadwood); each button's accessible name and tooltip carry the full option name. Identity is `areaId` + engine tree id. |
| R5 Commitment bar | VERIFIED FOR FEATURE SCOPE | R5-a Execute hidden before approval; R5-b approval locks editing, quote frozen; R5-c Execute opens the existing confirmation dialog, Back changes nothing, Confirm executes with year unchanged; R5-d Cancel uses the existing command (orders not restored). No "Return to draft". |
| R6 Tutorial & focus | VERIFIED FOR FEATURE SCOPE (partial a11y, see issues) | R6-a close button / Escape / backdrop never change the plan; R6-b focus returns to the opener; R6-c gold highlight lands on the real `#approve` inside the overlay while the card stays on top. `planControl()`/`viaPane()` and tutorial checks unchanged. **No Tab focus trap** (see unresolved issues). |
| R7 Overview default | VERIFIED FOR FEATURE SCOPE | R7-a new woodland opens on overview ("only the starting year is recorded"); R7-b 6 charts over Years 0–16, 17 year columns, thinning marked for executed years 0 and 6 only. |
| R8 Timeline projection | VERIFIED FOR FEATURE SCOPE | R8-a living stems and area-weighted BA equal `history/year` recorded values for Years 3, 9, 16, and Year 0 matches the work receipt; R8-b foreign session 409; R8-c History never mutates; R8-d delayed in-flight response discarded after Advance (see note on request count). Fence-validated, one snapshot under `multiHost.SyncLock`, `startYear`/`maxYears` pagination (≤200). Existing index/year/economy-year endpoints unchanged. |
| R9 Data truth | VERIFIED FOR FEATURE SCOPE | R9-a "Quadratic mean DBH" with explanation, never "average DBH"; R9-b money series only from recorded settlements; regeneration labelled as an abundance index. Money Off: "Not recorded", never €0. Current deadwood is a single CURRENT reading. |
| R10 Year breakdown | VERIFIED FOR FEATURE SCOPE | R10-a thinning year: paired bars (start / after work / observed Y+1), Work Executed Y vs Observed Y+1, existing detail cards under "Detailed records…"; R10-b quiet year; R10-c "Observed Year 17 has not happened yet"; R10-d "← Overview" in one action. |
| R11 Then vs. Now | VERIFIED FOR FEATURE SCOPE | R11-a bars for the captured focal tree with actual years ("Then · Yr 0", "Now · Yr 3"); the original table is kept in "All readings". |
| R12 Competition capture | VERIFIED FOR FEATURE SCOPE | R12-a honest text; R12-b snapshot without competition shows "Earlier competition not recorded", schemaVersion 1 unchanged; R12-c with the focal tree read now: Then 5.461 vs Now 4.586, both `currentTotal`. Only `currentTotal` stored, only for the same rack/tree under a matching competition tag and unchanged committed stand (session, year, annual and work revision). |
| R13 Option E style | VERIFIED FOR FEATURE SCOPE | R13-a snag symbol stays vector after async art load; stump has no cross (R14-a). Inline SVG only. |
| R14 Physical dimensions | VERIFIED FOR FEATURE SCOPE (with disclosed proxies) | R14-a snag reach < former crown radius, 0 snag shadows, 0 crosses; R14-b stump diameter = dbhCm/100 (0.349 m drawn for 34.9 cm); R14-c fallen stems carry recorded diameter + height proxy, 91 wind-rotated, no duplicates; R14-d drawn snag/log ID sets equal the active Standing/Fallen records exactly; R14-e geometry scales with zoom (log 535 → 811 px at 1920); R14-f Habitat lens. |
| R15 Renderer seam | VERIFIED FOR FEATURE SCOPE | Nine-method interface untouched; `renderer-svg.js` still imports no `store.js` (module graph PASS); R15-a single- and multi-rack maps; R15-b legend samples. |
| P1–P14 preservation | Spot-checked | P2 card minimise/restore, P3 gold highlight, P4 three-page intro, P5/P6 crop gate + Fell this tree, P8 ring 0.46 ordinary / 1 selected; Woodland/Trees tabs and "Rack" wording unchanged by source inspection. Not every P item has a browser gate (see "not verified"). |

## Gates actually run

| Gate | Command | Result |
|---|---|---|
| P0 reference | copied `.p0ref` read-only from the integration worktree; 4 checks (csproj pin, DLL sha256, `.sha256` record, provenance) | all `9a99f781…4b3`, PASS |
| Debug build (clean) | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --nologo --disable-build-servers --no-incremental` after removing `src/Ui/bin/Debug` and `src/Ui/obj/Debug` | PASS, 0 warnings / 0 errors |
| Release build (clean) | same with `-c Release` | PASS, 0 warnings / 0 errors |
| Module graph | `node build/2d-gate/module-graph.mjs <out.json>` from the lab root, gate file unmodified | PASS (26 modules, acyclic) |
| File fence | `git diff --name-status 19a35db0` classified against packet §5 | PASS — 20 files, all in fence, none protected or read-only |
| Protected paths | rules of `build/2d-gate/protected-paths.txt`; wwwroot tree id | PASS; `dabdbd7f…` = pinned |
| Frozen anchors | `build/2d-gate/frozen-anchors.json`: every `sourceChecks` regex at HEAD vs base vs pinned sha; `build/` diff | PASS for anchors 1–6 and 8; `build/` unchanged. Anchors 7 and 9 are runtime stdout anchors: not re-run (no Core/test file changed; not requalified). |
| Browser matrix | `tests/ui-redesign/run-ui-redesign.sh <evidence>` (both viewports, all phases) | **108 PASS / 0 FAIL** |

Tool versions: .NET SDK 8.0.134 at `~/.dotnet` (global.json pins 8.0.133 with `rollForward: latestPatch`), Linux node v26.14.0
(`/home/jer/.local/share/vite-plus/bin/node`), Playwright 1.65.2 (`/home/jer/.npm/_npx/705bc6b22212b352/node_modules/playwright`),
Chrome for Testing 159.0.8154.6 (`~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`, headless). TMPDIR was
`/home/jer/.ccf-orch/tasks/CCF-2D-UI-REDESIGN-20261202/tmp` (outside the repository).

Reproduce: build Debug, then
`NODE=$(command -v node) PLAYWRIGHT_MODULE=<playwright>/index.mjs CHROMIUM=<chrome> tests/ui-redesign/run-ui-redesign.sh <evidence dir outside repo>`.
Each viewport uses a scratch fixture copy and scratch `XDG_DATA_HOME`; capability URLs are redacted from `run.log`.

## Browser evidence (outside the repository)

Directory: `/home/jer/.ccf-orch/tasks/CCF-2D-UI-REDESIGN-20261202/evidence/final-ac028d76/`
(`run.log`, `summary-1920x1080.json`, `summary-1280x720.json`). Screenshots, each at `1920x1080-` and `1280x720-` prefixes:
`plan-overlay-14-pending.png`, `plan-overlay-approved.png`, `plan-execute-confirm.png`, `plan-overlay-mixed.png`,
`plan-overlay-money-off.png`, `history-empty.png`, `history-overview.png`, `history-year-thinning.png`, `tutorial-plan-overlay.png`,
`tutorial-then-now.png`, `deadwood-map-fit.png`, `deadwood-map-zoomed.png`, `deadwood-habitat-lens.png`, `deadwood-legend.png`
(28 PNG files).

Console / network: 0 console or page errors and 0 failed requests or unexpected HTTP errors at either viewport (gates CONSOLE and
NETWORK; deliberate 409 refusals are excluded by design). Server stderr was empty.

Scenarios: Work Plan on a 40 m × 40 m two-rack Forest Maker woodland (the tutorial starter recipe) with Money On, 14 real pending Fell
orders (7 per rack), and a Money Off copy; History on the same recipe run to Year 16 with executed thinning in Years 0 and 6;
tutorial via the real opening dialog and lesson 1; deadwood on preset `fm-064-sitka-edge-broadleaves-v1` with standing deadwood and
windthrow on, three felled trees (one left as deadwood), run to Year 20 (78 standing snags and 114 fallen records across the two racks
shown; windthrow in Year 20).

## Historical data limitations (R9)

- The annual record stores per-rack `QuadraticMeanDbhCm`, not arithmetic average DBH. History shows "Quadratic mean DBH"; a historical
  arithmetic average would need persistence/data expansion (out of packet).
- Whole-woodland figures are server-side display aggregates of recorded per-rack values: basal area weighted by rack area; quadratic
  mean DBH pooled as √(Σ nᵢ·qmdᵢ² / Σ nᵢ). Labelled DERIVED next to RECORDED.
- "Start of Year Y" is the recorded state after the annual step ending in Y (Year 0: the first work receipt's "before", else the first
  annual step's "before"). "After work" exists only in years with executed Fell work (last receipt's "after").
- Natural regeneration is the engine's abundance index summed over species and racks (not seedling counts); null when not recorded.
- Timber sold / felled-left-as-deadwood volumes and timber income come only from recorded settlements (Money On). Money Off: not recorded.
- Deadwood added by natural death is shown as recorded natural-death counts; deadwood returned to the forest floor is not recorded by
  year; current deadwood is one CURRENT reading.

## Deadwood dimension assumptions (R14)

- Stem diameter = recorded `dbhCm` / 100 (unit conversion in `main.js`), for felled stumps, standing snags and fallen stems.
- Fallen stem length = recorded pre-fall `heightM` of the same tree, a **disclosed proxy** (`data-length-source="height-proxy"`); no log
  length is recorded. The stem lies from the stem base along the recorded wind bearing (or the previous default orientation when no
  bearing exists), tapering to ~28 % at the tip. Stems can extend past a rack edge, as a fallen tree would.
- Snag branch footprint is **symbology**: stem radius + min(0.75 m, 0.6 × recorded crown radius). No retained snag height, broken top
  or volume is invented. Branch stubs and lichen on fallen stems are seeded per id (decoration only).
- Missing tree record (rack not loaded) → schematic fallback marked `data-stem-dims="unavailable"` (0 occurrences in the runs).
- Click/hit targets are unchanged Core values (snag hit disc = former crown radius, stump 0.35 m); visible geometry was not enlarged.

## Unresolved issues and limitations

1. ~~No Tab focus trap~~ — fixed in Repair 1 (F-002).
2. ~~R8-d request count~~ — the original gate never raced (review F-003); replaced in Repair 1 by a genuine out-of-order race.
3. **Fully decayed deadwood** (`CompleteBreakdown`) did not occur by Year 20 in the scenario, so the "no ghost after full decay" path is
   verified by inspection only (unchanged filters in `main.js`).
4. **Fallen stems at true length are visually prominent** (15–29 m lines across racks). This follows the owner's physical-size rule
   with the height proxy; owner may want to review the look.
5. **Stumps are tiny at fit zoom** (≈3–6 px). Correct at physical size; visible when zoomed.
6. ~~The unused `icons/deadwood.png` is still fetched~~ — removed in Repair 1 (F-006).
7. The two new API routes are JSON routes in `MultiRoutes.cs`; the hard rule against adding a "route" was read as the static
   module/asset route that a new JS module would need (packet §5). The packet explicitly requests `POST api/multi/history/timeline`.
8. Their 409 refusals return `{fence, refusal}` without a view (lighter than the existing history refusals); the page never applies them.
9. The overlay is driven by `body[data-plan-overlay]`; it also closes when the inspector collapses or blank start returns.

## NOT verified (not run, with reasons)

- `build/2d-gate/selftest.sh`, the full `build/2d-gate.sh`, Unity, legacy smoke scripts (`tests/ui-smoke*.sh`), Core.Tests and
  Phase1.Save.Tests: **NOT RUN** by instruction (no `src/Core/**` change).
- Existing browser suites (`tests/fullscreen-layout-ui`, `floating-tutorial-ux`, `tutorial-part1-ui`, `tutorial-flow-fix`,
  `phase1-time-history-ui`, `map-ring-polish`, standing-snag/deadwood drivers, `s0c-parity`): **NOT RUN**. Some are likely affected by
  intended DOM/visual changes: `#execute`/`#cancel-approved` moved from `#approved-box` into the commitment bar; the Work Plan is now an
  overlay; History opens on charts (detail cards are under a `<details>`); snag `use` width is no longer 2 × crown radius;
  `.stump-x` and the old `stump-disc` circles are gone; Fell rows are table rows, not `li` items.
- Windows/Edge, other browsers, non-desktop viewports, screen readers: not tested.
- Anchors 7 and 9 (runtime stdout fingerprints): not requalified; no Core or Core test file changed.
- Owner visual acceptance of the Option E art and overlay styling: pending.
- Independent review: not done (to be dispatched by the coordinator against the pushed candidate).
