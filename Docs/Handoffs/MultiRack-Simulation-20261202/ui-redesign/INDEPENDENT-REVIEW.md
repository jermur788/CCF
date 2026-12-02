# Independent Review (Round 3 — Amendment Delta) — CCF-2D-UI-REDESIGN-20261202 (Lane E)

| Field | Value |
|---|---|
| Task | `CCF-2D-UI-REDESIGN-20261202` — Lane E amendment: replace synthetic inline-SVG tutorial introduction illustrations with authentic Unity runtime onboarding images |
| Review round | **Round 3 (targeted amendment delta + regression review)** following Round-2 `APPROVED` of `fa37f50f` (Round-1 `NEEDS CHANGES` of `00a34c33` → Round-2 `APPROVED` of `fa37f50f`) |
| Reviewer identity | **Gemini 4 Neon** on the **Antigravity** provider — the packet's primary reviewer. I did **not** author any implementation, test, specification, or builder handoff code for this task and did not rely on the builder's conclusions. |
| Independence & freshness | Fresh separate conversation session (`38ad3809-b52c-4aec-b335-071c65955d53`), independent from the builder (Claude Opus 5.5) and from prior review sessions (Round 1 `cff19243`, Round 2 `6203caad`), operating in a dedicated read-only-on-code review worktree (`/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UIRedesign-Review-R3-20261202`) with direct diff/source inspection, SHA-256 and Git-blob authenticity verification, live HTTP route/CSP checks, clean Debug and Release builds, module-graph verification, full independent re-execution of both `tutorial-playtest-polish` and `ui-redesign` browser suites across `1920×1080` and `1280×720`, screenshot inspection, and an independent Playwright edge-case probe (session caching/reopen and HTTP 500 failure path). |
| Reviewed commit (HEAD) | `9647bb47965d553fe00c378ce162fe244016775a` (amendment code commit `95d97b2b96404b37547c816139cd9188ff3caf60` + amendment handoff commit `9647bb47`) |
| Prior Round-2 approved commit | `fa37f50f613f1cb8072c1e5bca327dcee20e1bf6` (code `526a7196` + handoff `fa37f50f`) |
| Pinned base | `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` (`origin/integration/2d-sim`) |
| Review branch | `docs/multi-2d-ui-redesign-review-r3-20261202-v1` |
| Review date | `2026-12-02` |
| **Verdict** | **APPROVED** |

**No-source-modification attestation:** I did not modify any implementation source file, project file, asset file, test file, specification file, builder handoff, protected path, read-only file, feature worktree, `integration/2d-sim`, or the Round-1 / Round-2 review branches. The sole file created and committed by this review is `Docs/Handoffs/MultiRack-Simulation-20261202/ui-redesign/INDEPENDENT-REVIEW.md` on `docs/multi-2d-ui-redesign-review-r3-20261202-v1`.

---

## 1. Verdict Rationale

The post-Round-2 amendment (`fa37f50f..9647bb47`, code commit `95d97b2b`) cleanly replaces the synthetic inline-SVG tutorial introduction diagrams with the three authentic Unity runtime onboarding PNGs from `origin/main`, preserves the strict `img-src data:` Content-Security-Policy without widening `PlayerApi.cs` or touching `build/2d-gate/**`, keeps the two-column side-by-side dialog layout free of overflow or distortion at both `1920×1080` and `1280×720`, strengthens G1 in `drive-tutorial-polish.mjs` without weakening G2–G4, stays strictly inside the 26-file amended fence with a minimal 3-line `SitkaP1.Ui.csproj` change, and introduces zero regressions.

All independent verification gates passed:
- Clean Debug build (**0 warnings / 0 errors**) and Clean Release build (**0 warnings / 0 errors**).
- `node build/2d-gate/module-graph.mjs` (**PASS**, 26 modules, acyclic, `renderer-svg.js` seam intact).
- `tests/tutorial-playtest-polish/run-tutorial-polish.sh` (**OVERALL PASS**, all 8 gate runs `G1–G4 × 2 viewports` pass).
- `tests/ui-redesign/run-ui-redesign.sh` (**122 PASS / 0 FAIL**, `OVERALL: PASS`, zero regression across both viewports).
- Live HTTP asset serving & 404 negative checks, plus an independent Playwright probe verifying session caching across repeated Back/Next/reopen and the previously browser-untested `"Illustration unavailable"` HTTP 500 failure path.

No **BLOCKER**, **MAJOR**, or **MINOR** defects were found. Two non-blocking **NIT** observations and one **Visual Judgement** item for optional owner decision are documented below.

---

## 2. Per-Item Independent Verification Results (Items 1–8)

### Item 1 — AUTHENTICITY: **PASS**
- **Verified files:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/assets/intro/page-{1,2,3}.png` vs `origin/main:Assets/ForestPrototype/UI/Resources/Onboarding/page-{1,2,3}.png`.
- **Observed evidence:**
  | File | Page & Mapping (`curriculum.js:114-156,176-180`) | Bytes | Dimensions | SHA-256 (HEAD = `origin/main`) | Git Blob (HEAD = `origin/main`) |
  |---|---|---|---|---|---|
  | `page-1.png` | Page 1 (`progression` — *"What is continuous-cover forestry?"*) | `1,100,061` | `1672×941` RGB PNG | `b775eb9515dbb4a8e0916359e3f15f3ecb36701e70ddc33e832a2fece21b01ec` | `a0b6fdf6bb178fa6205fe866edbed8bc8563295b` |
  | `page-2.png` | Page 2 (`cycle` — *"How it works over time"*) | `1,052,980` | `1672×941` RGB PNG | `95ccacdf87039b48a4e2cf8705e7da9d26c72a82ad0a1ee193b0cf286022c8ee` | `a44e5f4a9a6f4cf3636afb3e45f0b1d7b7c3a74b` |
  | `page-3.png` | Page 3 (`transformation` — *"What happens in this woodland"*) | `869,128` | `1672×941` RGB PNG | `83596a3d02b4a15f88e73d18587dea95cd5e39c86e4906c73502b8db7c488168` | `5660933ca43e7c288ca7ac12d4c67affc837efbd` |
- **Negative check against Unity Editor approved-reference screenshots:** Confirmed none of `origin/main:specs/scenario-one-three-page-onboarding-v1/references/20261103-page-{1,2,3}-approved.png` (SHA-256 `9454b0fe…3ff4`, `0a723a7d…bd91`, `53ed0a9b…0fad`) were used. Visual inspection of all three PNGs confirms clean runtime artwork with no Unity Editor chrome or baked UI text. Committed as normal Git objects (no Git LFS).

### Item 2 — NO SYNTHETIC ART: **PASS**
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js:4,176-256`.
- **Observed evidence:**
  - `curriculum.js:4` imports only `{ el }` from `../dom.js` (`svg` import removed).
  - Case-insensitive grep across `curriculum.js` for `svg|canvas|rect|polygon|path` returned **0 matches**. All prior procedural drawing helpers (`ART`, tree/seedling/stump/ground/arrow/arc builders, cycle/panel builders) are deleted.
  - `renderIntroIllustration(page)` (`curriculum.js:239-256`) returns `<figure class="tutorial-intro-figure" data-intro-figure="...">` containing only `<img data-intro-art="...">` and `<figcaption class="small-note">`.
  - Runtime DOM verification across all 3 pages at both `1920×1080` and `1280×720` reported `figureShapes = 0` (`fig.querySelectorAll('svg, rect, polygon, path, canvas').length === 0`). Failure-path probe likewise confirmed `shapes: 0` with no synthetic fallback.

### Item 3 — SERVING AND CSP: **PASS**
- **Locations:** `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs:133-137,168-169`; `Tools/MultiRackSitkaP1Lab/src/Ui/PlayerApi.cs:34-35,402-418`; `Tools/MultiRackSitkaP1Lab/build/2d-gate/s0a-multi-asset-identity.json:49-51,103-105,157-159`; `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js:189-235,243`.
- **Observed evidence:**
  - Live `curl` checks against a disposable Debug server (`sitkap1-ui.dll`) verified:
    - `GET multi/tutorial/assets/intro/page-1.png` → `HTTP 200`, `Content-Type: image/png`, `1,100,061` B, SHA-256 `b775eb95…01ec`.
    - `GET multi/tutorial/assets/intro/page-2.png` → `HTTP 200`, `Content-Type: image/png`, `1,052,980` B, SHA-256 `95ccacdf…c8ee`.
    - `GET multi/tutorial/assets/intro/page-3.png` → `HTTP 200`, `Content-Type: image/png`, `869,128` B, SHA-256 `83596a3d…8168`.
    - Negative routes `page-4.png`, `page-0.png`, `multi/tutorial/assets/intro/`, and `multi/tutorial/assets/intro` → all `HTTP 404`.
    - `GET multi` returns unchanged `Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`.
  - `git diff 19a35db0..9647bb47` on `PlayerApi.cs` and `build/2d-gate/s0a-multi-asset-identity.json` is empty (unchanged).
  - Grep for `data:image` across `Tools/MultiRackSitkaP1Lab/src/Ui/` confirms zero base64 image payloads are inlined in tracked source (only prefix checks at `curriculum.js:230` and `renderer-svg.js:299`).
  - Independent Playwright `MutationObserver` probe confirmed `img[data-intro-art]` `src` was never set to an `http(s):` URL (`badSrc: []`, `cspErrors: []`), and exact session fetch counts across P1→P2→P3→P2→P1→P2→P3 cycling, closing via choice, and reopening via Learn (`#tutorial-intro-open`) were `{"page-1.png":1,"page-2.png":1,"page-3.png":1}`.

### Item 4 — LAYOUT: **PASS**
- **Locations:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js:113-157,243-255`; `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:655,686-694`.
- **Observed evidence:**
  - Two-column side-by-side flex layout preserved on all 3 pages at both viewports (`layout=side-by-side`, `figInside=true`, `dialogInViewport=true`).
  - `<img>` CSSOM (`curriculum.js:246-247`) sets `width: '100%'`, `height: 'auto'`, `maxWidth: '100%'`, `maxHeight: 'min(38vh, 26rem)'`, `objectFit: 'contain'`, with intrinsic `width="1672" height="941"` attributes reserving box aspect ratio prior to decode.
  - No distortion: at `1920×1080` each image box renders at `460×259` (`460/259 = 1.7761` vs natural `1672/941 = 1.7768`); at `1280×720` (`38vh = 219px`), `object-fit: contain` preserves exact aspect ratio cleanly inside the `460×219` box without stretching (confirmed visually on P1, P2, and P3 at `1280×720`).
  - Zero dialog, document, or body overflow at both viewports:
    - `1920×1080`: P1 dialog `1150/1150 × 540/540`; P2 `1150/1150 × 503/503`; P3 `1150/1150 × 574/574`; doc/body `1920/1920 × 937/937`.
    - `1280×720`: P1 dialog `1150/1150 × 501/501`; P2 `1150/1150 × 464/464`; P3 `1150/1150 × 534/534`; doc/body `1280/1280 × 577/577`.
  - `INTRO_PAGES` captions (235 / 133 / 201 chars) and Page-3 title (`"What happens in this woodland"`) have zero diff vs pinned base `19a35db0`.

### Item 5 — TEST INTEGRITY: **PASS**
- **Location:** `Tools/MultiRackSitkaP1Lab/tests/tutorial-playtest-polish/drive-tutorial-polish.mjs:1-10,44-54,230-299,445-454`.
- **Observed evidence:**
  - Inspected full diff `fa37f50f..95d97b2b` of `drive-tutorial-polish.mjs`: only G1 changed (`+56 / -13` lines); G2 (smooth start), G3 (Tutorial 1 copy), and G4 (start failure recovery) are untouched.
  - G1 checks are strictly stronger than the previous SVG shape-count check:
    - Bounded 15 s wait for `img.complete && naturalWidth >= 1000 && naturalHeight >= 500` (or early exit/fail if `[data-intro-unavailable]` appears).
    - Requires `src.startsWith('data:image/png;base64,')` with decoded base64 byte length exactly equal to the authentic file (`1100061` / `1052980` / `869128`).
    - Requires Resource Timing entry for `/multi/tutorial/assets/intro/page-N.png` fetched exactly `1x` with `responseStatus === 200`.
    - Requires computed `objectFit === 'contain'`, `data-intro-state="ready"`, `!unavailable`, and `figureShapes === 0` (`svg, rect, polygon, path, canvas`).
    - Requires `introClean` (`audit.issues.length === 0 && audit.csp.length === 0 && audit.bad.length === 0`, audited via CDP `Runtime.exceptionThrown`, `Runtime.consoleAPICalled`, `Log.entryAdded` CSP check, `Network.responseReceived` 404/5xx, and `Network.loadingFailed`).
    - Retains all previous G1 assertions (rendered min size `>= 240×120`, `aria-hidden="true"`, caption length/visibility, side-by-side layout, containment, zero overflow, focus, keyboard/mouse navigation, 3 choices, titles, counter).
  - Independently reproduced:
    - `tutorial-playtest-polish`: **8/8 gate runs PASS** (`G1–G4` at `1920×1080` and `1280×720`), `OVERALL PASS`.
    - `ui-redesign`: **122 PASS / 0 FAIL**, `OVERALL: PASS` across both viewports.

### Item 6 — FENCE: **PASS**
- **Observed evidence:**
  - `git diff --name-status 19a35db0d4acf830c0ec58fff3fb0bd59aa8a901..9647bb47965d553fe00c378ce162fe244016775a` lists **exactly 26 files**: the 20 Round-2 files plus the 6 newly touched amendment files (`SitkaP1.Ui.csproj`, `curriculum.js`, `assets/intro/page-{1,2,3}.png`, `drive-tutorial-polish.mjs`). The amendment delta `fa37f50f..9647bb47` touches 8 files total (those 6 plus already-in-fence `MultiRoutes.cs` and `IMPLEMENTATION-HANDOFF.md`).
  - Zero edits to protected paths: `src/Core/**`, `src/Ui/wwwroot/**` (tree ID `dabdbd7fa07cd01148af14464c45ceea02548378` matches pinned `protected-paths.txt` and `frozen-anchors.json`), `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `build/**`, `fixtures/**`, and `PlayerApi.cs`.
  - Frozen anchors 1–6 and 8 source pins plus `.p0ref/SitkaLab.Core.dll` SHA-256 (`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`) verified unchanged.
  - **`SitkaP1.Ui.csproj` minimality judgement:** **MINIMAL AND APPROPRIATE.** Diff (`SitkaP1.Ui.csproj:106-108`) adds exactly 3 explicit `<EmbeddedResource>` lines inside the existing art `ItemGroup`, reusing existing `<None Remove="multi/**" />` (line 33) and matching the established `LogicalName` convention. No packages, wildcards, output copies, build targets, or solution changes were introduced.

### Item 7 — REGRESSION: **PASS**
- **Observed evidence (all run independently on `9647bb47`):**
  - Clean Debug build: **PASS** (0 warnings / 0 errors).
  - Clean Release build: **PASS** (0 warnings / 0 errors).
  - Module graph (`build/2d-gate/module-graph.mjs`): **PASS** (26 modules, acyclic, all reachable from `main.js`, `renderer-svg.js` edges `['dom.js', 'map/contract.js']`).
  - `tests/tutorial-playtest-polish/run-tutorial-polish.sh`: **PASS** (8/8 gate runs across `1920×1080` and `1280×720`), confirming smooth tutorial start (`G2`: 0 Woodland Builder frames, 288 crowns, seed 20261130), copy (`G3`), and recovery (`G4`).
  - `tests/ui-redesign/run-ui-redesign.sh`: **122 PASS / 0 FAIL** across both viewports, confirming Work Plan overlay, History, Then vs. Now, Option E deadwood, `P4` three-page intro, `P2`/`P3` floating tutorial card & gold highlights, `R6-c`/`F002-tut` overlay+card interop, and `CONSOLE`/`NETWORK` 0 unexpected errors.
  - Independent Playwright probe confirmed: opening choice `"Explore on My Own"` persists `opening: "none"` in `localStorage`, reopening via Learn (`#tutorial-intro-open`) reuses cached `data:` URLs without re-fetching, and injecting HTTP 500 on `page-2.png` renders `<p class="small-note" data-intro-unavailable="HTTP 500">Illustration unavailable</p>` once with `img` hidden (`display: none`, `src: null`), caption visible, `shapes: 0`, `pageErrors: []`, and `p2Fetches: 1` (no retry storm on Back/Next).

### Item 8 — VISUAL JUDGEMENT (Non-Defect Report for Owner): **ACCEPTABLE UNDER AMENDMENT · OPTIONAL OWNER DECISION**
- **Inspected visuals:** Raw `page-{1,2,3}.png` plus rendered dialog captures across all three pages at `1920×1080` (`intro-page1/2-with-illustration-1920x1080.png`, `review/intro-page3-1920x1080.png`) and `1280×720` (`p1-1280x720.png`, `p2-1280x720.png`, `review/intro-page3-1280x720.png`).
- **Assessment:**
  - The authentic Unity runtime PNGs are full-screen 16:9 (`1672×941`) backdrop canvases containing a blurred outer forest frame and a large dark slate inner panel designed for Unity to draw headings, copy, and buttons directly over the upper/lower bands (and on Page 3, transition arrows/labels in the empty centre gap between the two isometric woodland islands).
  - Placed unmodified in the web dialog's right-hand column (`460×259` at `1920×1080`; ~`389×219` contained bitmap at `1280×720`), **Pages 1 and 2** exhibit ~55–60% empty dark slate/border area above and below the central illustration strip, and **Page 3** shows a wide empty dark gap between the two islands. The illustrated strips themselves remain crisp and legible, and the captions accurately explain each visual.
  - **Judgement:** This is **not a code defect** — it is a direct, unavoidable consequence of the owner's instruction to use the authentic runtime onboarding PNGs unmodified, and the builder honestly flagged it in `IMPLEMENTATION-HANDOFF.md:152-154`.
  - **Recommended owner decision:** Raise as an optional post-acceptance polish choice — either **(a)** keep unmodified for strict byte-for-byte parity with Unity's `Resources/Onboarding/page-*.png`, or **(b)** authorise a small follow-up amendment to crop out the empty Unity text bands (producing tighter illustration-only derivatives from the same source PNGs so the woodland art fills the figure box at ~2× visual scale).

---

## 3. New Findings (Severity Classified)

No **BLOCKER**, **MAJOR**, or **MINOR** findings were identified.

- **NIT-R3-1 (NIT — eager preload for returning sessions):** `initTutorial()` (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:656`) calls `renderIntroPage()` unconditionally at startup, which invokes `renderIntroIllustration()` (`curriculum.js:241`) and pre-fetches all three intro PNGs (~3.0 MB total) even when a returning player already has a persisted opening choice (`progress.opening !== null`) and does not open the introduction. Over local memory-served loopback this completes cleanly with zero errors and ensures instant rendering if reopened from Learn, so it is non-blocking; deferring `loadIntroArt()` until the dialog actually opens would avoid unnecessary startup fetches for returning players.
- **NIT-R3-2 (NIT — handoff build-table omission):** In `Docs/Handoffs/MultiRack-Simulation-20261202/ui-redesign/IMPLEMENTATION-HANDOFF.md:130`, the amendment results table logs only a Debug build on `95d97b2b` (no clean Release build row). This reviewer independently executed a clean Release build on `9647bb47` and confirmed `0 Warning(s) / 0 Error(s)`.

---

## 4. Verification Scope: Run vs. Inspected vs. Could Not Verify

### Actually run by this independent reviewer (on `9647bb47`, `TMPDIR=/tmp/ccf-r3-review-tmp` outside repo)
- **Toolchain observed:** `.NET SDK 8.0.134` (`~/.dotnet/dotnet`), `Node v26.14.0` (`/home/jer/.local/share/vite-plus/bin/node`), `Google Chrome for Testing 159.0.8154.6` (`~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`), Playwright (`/home/jer/.npm/_npx/705bc6b22212b352/node_modules/playwright/index.mjs`).
- **Asset authenticity & file-fence checks:** `sha256sum`, `file`, `stat`, `git rev-parse` blob comparison against `origin/main`, negative SHA-256 comparison against `20261103-page-*-approved.png`, `git diff --name-status` (26 files vs base, 8 vs R2), `wwwroot` tree ID (`dabdbd7fa07cd01148af14464c45ceea02548378`), frozen anchors 1–6 & 8 source pins, `.p0ref/SitkaLab.Core.dll` SHA-256 (`9a99f781…4b3`), `curriculum.js` / `src/Ui/` greps. All **PASS**.
- **Module graph:** `node build/2d-gate/module-graph.mjs /tmp/ccf-r3-review-tmp/module-graph.json` from lab root → **PASS** (26 modules, acyclic, 1 module script tag).
- **Clean Debug build:** `rm -rf src/Ui/bin/Debug src/Ui/obj/Debug src/Core/bin/Debug src/Core/obj/Debug && ~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug -p:P0CorePath=<integration .p0ref> --nologo --disable-build-servers --no-incremental` → **PASS, 0 Warning(s), 0 Error(s)**.
- **Clean Release build:** same with `-c Release` → **PASS, 0 Warning(s), 0 Error(s)**.
- **Live HTTP route & CSP check:** disposable Debug server + `curl` against `page-{1,2,3}.png` (HTTP 200, `image/png`, exact SHA-256), `page-4.png`/`page-0.png`/`intro/`/`intro` (all HTTP 404), and `/multi` CSP header (`img-src data:` unchanged) → **PASS**.
- **Full `tutorial-playtest-polish` suite:** `REVIEW_SHOTS=1 bash tests/tutorial-playtest-polish/run-tutorial-polish.sh /tmp/ccf-r3-tutorial-polish` → **OVERALL PASS** (all 8 gate runs: `G1–G4` × `1920×1080` and `1280×720`).
- **Full `ui-redesign` suite:** `bash tests/ui-redesign/run-ui-redesign.sh /tmp/ccf-r3-ui-redesign` → **`GATES: 122 PASS, 0 FAIL` / `OVERALL: PASS`** across `1920×1080` and `1280×720`.
- **Independent Playwright edge-case probe** (fresh Debug server, `1280×720`):
  - Probe 1 (P1/P2 `1280×720` captures, multi-cycle Back/Next, `"Explore on My Own"` persistence, Learn reopen, `MutationObserver` on `img[src]`): `fetches: {"page-1.png":1,"page-2.png":1,"page-3.png":1}`, `badSrc: []`, `cspErrors: []`, `pageErrors: []`, `savedOpening: "none"`, `p3State: {state:"ready", naturalW:1672, naturalH:941, dataUrl:true}` (**PASS**).
  - Probe 2 (HTTP 500 injected on `page-2.png`, Back/Next cycle): `p2Fetches: 1`, `imgState: "failed"`, `imgDisplay: "none"`, `imgSrc: null`, `noteCount: 1`, `noteText: "Illustration unavailable"`, `noteAttr: "HTTP 500"`, `captionVisible: true`, `shapes: 0`, `pageErrors: []` (**PASS**).

### Inspected (code, specs, logs & screenshots)
- Full amendment diff (`fa37f50f..9647bb47`) across all 8 changed files (`SitkaP1.Ui.csproj`, `MultiRoutes.cs`, `curriculum.js`, `page-{1,2,3}.png`, `drive-tutorial-polish.mjs`, `IMPLEMENTATION-HANDOFF.md`), plus context in `PlayerApi.cs`, `runner.js`, `s0a-multi-asset-identity.json`, `protected-paths.txt`, `frozen-anchors.json`, `ORCHESTRATION-PACKET.md`, and Round-1/Round-2 `INDEPENDENT-REVIEW.md`.
- Builder `repaired-screens/run.log` and `amend-intro-art-95d97b2b/run.log`.
- Visual inspection of 10 PNGs: raw `page-{1,2,3}.png`, builder `repaired-screens/page{1,2,3}-1920x1080.png` & `page3-1280x720.png`, reviewer `/tmp/ccf-r3-tutorial-polish/` captures (`intro-page1/2-with-illustration-1920x1080.png`, `review/intro-page3-{1920x1080,1280x720}.png`, `review/tutorial-start-1280x720.png`), and reviewer probe captures (`p1-1280x720.png`, `p2-1280x720.png`).

### Could not verify / NOT TESTED
- Screen readers / real assistive technology, non-Chromium browsers (Edge/Windows/Firefox), and non-desktop viewports (out of packet/amendment scope).
- Runtime stdout frozen anchors 7 and 9, `Core.Tests`, `Phase1.Save.Tests`, `selftest.sh`, full `2d-gate.sh`, Unity, and legacy browser suites (out of scope per Packet §12; zero `src/Core/**` changes).
- Owner subjective aesthetic acceptance of the unmodified Unity dark-panel framing inside the two-column web dialog (Item 8 above).

---

Reviewed commit 9647bb47965d553fe00c378ce162fe244016775a. Verdict: APPROVED.
