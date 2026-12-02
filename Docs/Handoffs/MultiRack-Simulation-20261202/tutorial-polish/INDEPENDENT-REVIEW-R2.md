# Independent Re-Review (Repair 1) — Lane A: 2D Tutorial Content, Illustrated 3-Page Intro & Smooth Start

## Review Identity & Scope

| Field | Value |
|---|---|
| Reviewer | Gemini 4 Neon (High), independent re-review sub-agent (fresh thread) |
| Dispatched by | Coordinator thread `8ede674d-3126-4d0f-b064-1454cc4639a2` (independent of implementer) |
| Scope | Narrow delta re-review of Repair 1 (`1ce9c1dd..93e94685`) against prior findings (`62660281`) and test-hardening requests |
| Review worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-TutorialPolish-Review-20261202` |
| Review branch | `review/multi-2d-tutorial-content-intro-20261202-v1` |
| Review-branch HEAD before this document | `fd2644477e5980a70efa27951bdba8c369019a36` (tree equals feature HEAD `93e94685` + prior `INDEPENDENT-REVIEW.md`) |
| Reviewed branch | `feat/multi-2d-tutorial-content-intro-20261202-v1` |
| Reviewed feature HEAD | `93e94685fe712484b259b33ee97b24466c77daf1` |
| Reviewed product/code HEAD | `cc8201f2150f8b9bc4c8bfecf2c5a6da44576814` |
| Prior reviewed HEAD | `1ce9c1dd00b04c952c27f57424d942437e241311` (first review `6266028157cfc325663f92391d4b8d56cc238bd9`) |
| Pinned base / context commit | `e2fcc76812f2f82737c10a3c2844a719eaa9ec64` (`origin/integration/2d-sim`) |
| Independent re-check evidence directory | `/home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/independent-review-r2/` (mode `700`) |
| Source edits made by reviewer | None (read-only on all source; only this review document added on the review branch) |

---

## Independent Verification Run

All commands were executed fresh inside `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-TutorialPolish-Review-20261202/Tools/MultiRackSitkaP1Lab` (with tree verified identical to feature HEAD `93e94685fe712484b259b33ee97b24466c77daf1` across all source/test/handoff files):

1. **`.p0ref` integrity check**
   - Command: `(cd .p0ref && sha256sum -c SitkaLab.Core.dll.sha256)`
   - Result: **PASS** (`SitkaLab.Core.dll: OK`; log: `independent-review-r2/p0ref-sha256.log`)
2. **Clean .NET build**
   - Command: `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental`
   - Result: **PASS** — `Build succeeded. 0 Warning(s), 0 Error(s)` (log: `independent-review-r2/dotnet-build.log`)
3. **2D JS module graph gate**
   - Command: `node build/2d-gate/module-graph.mjs`
   - Result: **PASS** — `MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag` (log: `independent-review-r2/module-graph.log`)
4. **Targeted tutorial-polish suite (invoked directly, NOT via `bash`)**
   - Command: `REVIEW_SHOTS=1 tests/tutorial-playtest-polish/run-tutorial-polish.sh /home/jer/Development/CCF-Multi-2D-TutorialPolish-Evidence-20261202/independent-review-r2`
   - Result: **OVERALL PASS — 8/8 gates** (exit `0`, Chromium `156.0.8078.79`, Node `v26.14.0`; log: `independent-review-r2/run.log`; JSON: `tutorial-polish-{summary,recovery}-{1920x1080,1280x720}.json`):
     - `1920x1080` (`main`): **3/3 PASS**
       - `G1`: PASS — P1 `534x193` (75 shapes), P2 `534x362` (39 shapes), P3 `534x225` (60 shapes); all `layout=side-by-side`, `figInside=true` (all 4 edges), `dialogInViewport=true`, zero scroll overflow on dialog (`1150/1150`), doc and body (`1920x993`), nav + focus OK.
       - `G2`: PASS — 57 frames sampled, `woodland-dialog` open frames `0`, open-and-visible frames `0`, open mutations `0` (visible `0`); first crown frame 20 (`521 ms`), loading note 16 frames; `crowns=288`, `racks=2`, `recipe.seed=20261130`, `retry offered=false`, `step=observe`, `anyDialogOpen=false`, `blank=null`; 0 console/page/CSP/404/5xx errors.
       - `G3`: PASS — Step 1 exact prompt, no `"living tree"`, DBH/BA + 40–55 range; Step 5 6/6; Step 9 Jaccard `0.10 < 0.35`, `noLearnTab=ok` (including `why`), `thenNowKept=ok`.
     - `1920x1080` (`recovery`): **1/1 PASS**
       - `G4`: PASS — (a) guard 409 on Start: `requests=1`, `step=observe/read`, in-card retry `"Create the starter woodland"`, guard alert `InjectedGuardRefusal`, `dialog open=false`, `seed=null`; (b) dropped connection on retry: `requests after 2 s=2` (no auto re-send), `transportNote=transport` (`shown=true`), `retryInCard=true`, `dialog open=false`; (c) retry reachable: `requests=3`, `crowns=288`, `racks=2`, `seed=20261130`, `retry=false`, `transportNote=null`, `alert=""`; `woodland-dialog` open frames `0/318`, open mutations `0`; errors `0` (1 injected `ERR_CONNECTION_REFUSED` ignored), CSP `0`, 404/5xx `0` (1 injected `LOAD_FAIL` ignored).
     - `1280x720` (`main`): **3/3 PASS**
       - `G1`: PASS — P1 `534x193`, P2 `534x279`, P3 `534x225`; all `side-by-side`, zero overflow (`1280x633`).
       - `G2`: PASS — 58 frames sampled, `0/0/0`, first crown frame 20 (`534 ms`), loading note 17 frames, `crowns=288`, `racks=2`, `seed=20261130`, `retry=false`, 0 errors.
       - `G3`: PASS (identical).
     - `1280x720` (`recovery`): **1/1 PASS**
       - `G4`: PASS — same (a)/(b)/(c) outcomes; `woodland-dialog` open frames `0/304`, open mutations `0`; 0 real errors/CSP/404-5xx.
5. **Fresh detached worktree executable-mode check (`100755`)**
   - Checked `git ls-tree 93e94685fe712484b259b33ee97b24466c77daf1 Tools/MultiRackSitkaP1Lab/tests/tutorial-playtest-polish/run-tutorial-polish.sh` → `100755 blob 200e12c2dba1ab64c397d6a255a09a9ff53c7e5f`.
   - Created a throwaway detached worktree of `93e94685` under `/tmp`, verified mode `-rwxrwxr-x`, executed `run-tutorial-polish.sh` directly → exited `2` (`STOP: build first...`), confirming direct execution works (no exit `126: Permission denied`), then removed the throwaway worktree.
6. **Independent pre-repair mutant verification**
   - In a throwaway detached worktree of `93e94685` under `/tmp` (with `.p0ref` copied in and `runner.js` replaced via `git show 1ce9c1dd:.../runner.js`), rebuilt `SitkaP1.Ui.csproj` and ran `drive-tutorial-polish.mjs --viewport 1920x1080 --phase recovery`:
   - Result: **FAIL (`0/1 gates`, exit `1`)** — `timed out waiting for Step 1 retry after an injected guard refusal` (log & JSON: `independent-review-r2/mutant-check/`). Independently confirms the implementer's mutant claim without touching the review worktree.
7. **Required intro screenshot stability check**
   - `sha256sum` confirms `intro-page1-with-illustration-1920x1080.png` (`f949465b...`) and `intro-page2-with-illustration-1920x1080.png` (`0d503d78...`) are byte-identical across the evidence root, `repair-1/`, and `independent-review-r2/`.
   - Visually inspected `recovery-guard-refusal-{1920x1080,1280x720}.png` and `recovery-transport-{1920x1080,1280x720}.png` (both `repair-1` and `independent-review-r2`): guard refusal alert renders clearly without any Woodland Builder dialog; after dropped connection on retry, the dock scrolls down to reveal the `starterNeeded` message and the in-card `CHROME.starterTransport` note (`"The page server did not answer, so the tutorial woodland may not have been set up..."`).

---

## Finding-by-Finding Verdict

| # | Original required fix | Repair 1 change inspected | Independent verdict |
|---|---|---|---|
| 1 | **G1 false pass & top-edge bound** (`drive-tutorial-polish.mjs`) | `pageOk` (`line 256`) now requires `p.layout === 'side-by-side'`; `figInside` (`line 243`) now includes `f.y >= db.y - 1`. | **FIXED (PASS)** — stacked layouts and top-edge clips can no longer pass at `1920x1080` or `1280x720`. |
| 2 | **Silent-start recovery & comments** (`runner.js`, `curriculum.js`, handoff) | `renderStepCard` (`lines 363–392`) computes `needsStarter = Boolean(lesson.starter) && !ui.starterLoading && !CHECKS.woodlandIsStarter(snapshot, { starter: lesson.starter })` and renders `#tutorial-create-starter` (shared `starterButton()`) + `CHROME.starterNeeded` on `kind: 'read'` steps as well as action steps. `useLaneReads` failure (`line 533`) calls `queueRender()` before returning. `outcome.kind === 'transport'` (`lines 548–552`) sets `ui.starterTransportLost = true` (included in `renderKey`, `line 736`), calls `queueRender()`, shows `CHROME.starterTransport` (`role="alert"`, `data-tutorial-starter-error="transport"`) above the retry button, opens no dialog, and performs no automatic re-POST. Unsaved-progress dialog fallback (`lines 492–495`, `554–558`) is unchanged. Header comment (`lines 478–489`) and handoff row `2·fail` match actual behaviour. | **FIXED (PASS)** — all four sub-items verified by code inspection and live CDP fault-injection (`G4` PASS + mutant FAIL). |
| 3 | **Test hardening** (`drive-tutorial-polish.mjs`) | G2 `g2ok` (`line 451`) now enforces `after.racks === STARTER_RACKS && after.recipe?.seed === STARTER_SEED && !after.retry` (`2` and `20261130`); G3 `noLearnTab` (`line 491`) now checks `[c9s.prompt, c9s.note, c9s.how, c9s.why]`. | **FIXED (PASS)** — starter identity, absence of retry after healthy start, and Step 9 `why` are all enforced. |
| 4 | **`run-tutorial-polish.sh` mode `100755`** | Committed with mode `100755` (`git ls-tree` verified). | **FIXED (PASS)** — verified both directly in the review worktree (8/8 PASS) and on a fresh detached worktree of `93e94685` (exit `2` build check, not exit `126`). |
| 5 | **Handoff corrections** (`IMPLEMENTATION-HANDOFF.md`) | Updated "Known limitations" (`lines 161–165`) to state Step 1 dock scrolling occurs at **both** `1920x1080` and `1280x720`; rewrote row `2·fail` (`line 55`) for accurate failure/transport semantics; added "Repair 1 (post-review)" section (`lines 188–244`) with R1–R9, G4 description, mutant check, and exact rerun results. | **FIXED (PASS)** — accurate against observed evidence (one trivial non-blocking editorial leftover noted in Handoff Audit below). |

No new material defects were introduced by Repair 1.

---

## G4 Methodology & Scope Audit

- **Real fault injection**: **Sound.** Uses Chromium CDP `Fetch.enable` matching `*api/multi/woodland/new*` at `requestStage: 'Request'`, intercepting `POST` only (`GET`/other requests passed through). Step (a) injects HTTP `409` JSON via `Fetch.fulfillRequest`; step (b) injects `ConnectionRefused` via `Fetch.failRequest`; step (c) calls `Fetch.continueRequest` so the real local ASP.NET Core server and Core engine create the woodland.
- **No automatic re-send assertion**: **Sound.** After clicking `#tutorial-create-starter` in (b) and waiting for `[data-tutorial-starter-error="transport"]` and non-busy state, the driver sleeps `2000 ms` and asserts `bRequests === 2` (1 from (a) + 1 from (b)), `b.transportNote === 'transport'`, `b.transportNoteShown === true`, `b.retryInCard === true`, `!b.woodlandDialogOpen`, and `b.seed !== STARTER_SEED`.
- **Dialog-frame monitoring**: **Sound.** `START_PROBE` is armed before the Page 3 Start click and stopped after (c) completes, sampling every `requestAnimationFrame` (`318` / `304` frames) plus `MutationObserver` on `#woodland-dialog` `open`. G4 requires `rec.frames > 0 && rec.openFrames === 0 && rec.openMutations === 0` (even stricter than `openVisibleFrames === 0`, while also logging `openVisibleFrames: 0` and `openVisibleMutations: 0`).
- **False-pass resistance**: **Sound.**
  - Error filtering (`lines 350–352`) ignores only entries matching `/ERR_CONNECTION_REFUSED/` (caused directly by `Fetch.failRequest(..., 'ConnectionRefused')`) and records them verbatim in `data.ignoredInjected` (verified: exactly 1 console error and 1 `LOAD_FAIL`, both `ERR_CONNECTION_REFUSED`).
  - Both (b) and (c) trigger retries via real hit-tested clicks (`click()` checks `scrollIntoView` + `elementFromPoint`), proving `#tutorial-create-starter` is actually clickable inside the scrollable dock.
  - Step (c) asserts `intercepted.length === 3`, `c.crowns > 0` (`288`), `c.racks === 2`, `c.seed === 20261130`, `!c.retry`, `c.transportNote === null`, and `!c.woodlandDialogOpen`.
  - Independently confirmed non-vacuous by the pre-repair mutant (`1ce9c1dd:runner.js`), which fails G4 immediately on step (a).
- **Scope judgement on G4 addition**: **Acceptable test hardening (recommended to keep).** G4 stays strictly inside `Tools/MultiRackSitkaP1Lab/tests/tutorial-playtest-polish/` (within Lane A's writable fence), runs in a separate fresh server session (`--phase recovery`) so it cannot perturb G1–G3 or G2's clean-start probe, and turns the previously static-only failure-recovery audit into a reproducible browser-level gate.

---

## Fence Audit (`e2fcc768..93e94685`)

- `git diff --name-status e2fcc76812f2f82737c10a3c2844a719eaa9ec64..93e94685fe712484b259b33ee97b24466c77daf1`:
  1. `A Docs/Handoffs/MultiRack-Simulation-20261202/tutorial-polish/IMPLEMENTATION-HANDOFF.md`
  2. `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js`
  3. `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js`
  4. `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js`
  5. `A Tools/MultiRackSitkaP1Lab/tests/tutorial-playtest-polish/drive-tutorial-polish.mjs`
  6. `A Tools/MultiRackSitkaP1Lab/tests/tutorial-playtest-polish/run-tutorial-polish.sh` (mode `100755`)
- Expected 6 paths only: **PASS (FENCE-OK)**.
- No new `.js` under `tutorial/**`: **PASS** (`0` added).
- Protected/fenced paths (`multi.html`, `multi.css`, `main.js`, `store.js`, `panels/`, `dialogs/`, `map/`, `src/Core/`, `src/Ui/wwwroot/`, `fixtures/`, `build/`, `specs/`, `Assets/`, `Packages/`, `ProjectSettings/`): **PASS (`git diff --quiet` clean)**.
- CRLF / CR / BOM scan across all 6 changed files at `93e94685`: **PASS** (`crlf=0`, `cr=0`, `bom=False` on all 6 files).
- Binary assets added to repository: **None**.

---

## Handoff-Accuracy Audit

| Updated handoff claim | Independent verification result |
|---|---|
| `dotnet build` 0W/0E, `module-graph.mjs` PASS 26 modules, direct `run-tutorial-polish.sh` exit 0, `8/8` gates PASS | **Confirmed** — reproduced cleanly at both viewports (`8/8` gates PASS, 0 warnings/errors). |
| `run-tutorial-polish.sh` mode `100755` works on fresh worktree without exit `126` | **Confirmed** — verified via `git ls-tree` (`100755`) and a fresh detached worktree (exit `2` build check). |
| Step 1 dock scrolling occurs at **both** `1920x1080` and `1280x720` (`lines 161–165`) | **Confirmed** — matches `tutorial-start-*` and `recovery-*` screenshots at both viewports. |
| Failure/transport semantics in row `2·fail` (`line 55`) and R2–R5 (`lines 197–200`) | **Confirmed** — matches `runner.js` line-for-line and live G4 behaviour, including the note (`lines 166–168`) that a prior guard alert remains visible during a subsequent transport loss until dismissed or cleared by a successful retry. |
| Mutant claim (`1ce9c1dd:runner.js` fails G4 on Step 1 retry after guard refusal) | **Confirmed** — independently reproduced in a throwaway detached worktree (`0/1` gates, exit `1`, identical timeout). |
| Required intro screenshots byte-identical to Repair 1 captures (`line 238`) | **Confirmed** — exact `sha256sum` match across root, `repair-1/`, and `independent-review-r2/`. |
| Minor non-blocking editorial note (`line 35`) | File-list bullet for `curriculum.js` still mentions `"two chrome strings"` (Repair 1 added a third, `CHROME.starterTransport`, documented in R4). Non-material. |

---

## Limitations

- As documented in `IMPLEMENTATION-HANDOFF.md`, the Core-refusal, payload-budget, unsaved-progress, and `useLaneReads` (≥3-rack) failure branches of `createStarterQuietly()` remain verified by static inspection only (not fault-injected in G4).
- `tests/screen-polish-ui/` was not re-run in R2 (Repair 1 did not touch intro dismiss, `main.js`, or blank-start wiring; G1 dismiss was already verified PASS in R1).
- Unity Editor, Core/Save sweeps, `selftest.sh`, and legacy smoke scripts remain outside Lane A scope.

---

```text
INTEGRATION DECISION
Status: APPROVED
Gate: G2 / G3 (Acceptance & Measurement Integrity — Lane A repair 1 re-check)
Reviewed branch: feat/multi-2d-tutorial-content-intro-20261202-v1
Reviewed HEAD: 93e94685fe712484b259b33ee97b24466c77daf1
Context commit: e2fcc76812f2f82737c10a3c2844a719eaa9ec64
SPEC ID / STATUS: N/A (PACKET ONLY)
Reasons:
- All three material findings and all test-hardening/handoff requests from the first review (62660281) are genuinely fixed in cc8201f2 and 93e94685: G1 now enforces `p.layout === 'side-by-side'` and top-edge `figInside` (`f.y >= db.y - 1`); `runner.js` renders `#tutorial-create-starter` on `kind: 'read'` steps whenever the starter woodland is absent, calls `queueRender()` before the `useLaneReads` failure return, and handles transport loss via an in-card alert (`CHROME.starterTransport`) + manual retry without auto-retrying or opening `#woodland-dialog` (leaving unsaved-progress confirmation intact); G2 asserts starter identity (`racks === 2`, `seed === 20261130`, `!retry`) and G3 `noLearnTab` includes `c9s.why`; `run-tutorial-polish.sh` is tracked as mode `100755` and runs directly on a fresh worktree; `IMPLEMENTATION-HANDOFF.md` accurately reports Step 1 dock scrolling at both viewports and the repaired failure/transport semantics.
- Independent verification passed cleanly on the review worktree: `.p0ref` SHA-256 OK, clean `dotnet build` 0 Warning(s) / 0 Error(s), `module-graph.mjs` PASS (26 modules, acyclic), and direct invocation of `REVIEW_SHOTS=1 tests/tutorial-playtest-polish/run-tutorial-polish.sh` passed 8/8 gates (G1-G4 x 1920x1080 and 1280x720) with 0 open/visible `#woodland-dialog` frames in G2 (0/57, 0/58) and G4 (0/318, 0/304).
- New G4 recovery gate is sound, acceptable test hardening inside `tests/tutorial-playtest-polish/` using real CDP `Fetch` interception in an isolated server session; independently confirmed non-vacuous by running the pre-repair `1ce9c1dd:runner.js` mutant in a throwaway detached worktree, which fails G4 (exit 1, timeout waiting for Step 1 retry).
- Fence audit against `e2fcc768..93e94685` is clean: only the 6 expected paths changed, zero new `.js` under `tutorial/**`, all protected/fenced paths untouched, zero CRLF/CR/BOM, and no binary assets added to the repository.
Required fixes / remaining gates:
- None for Lane A acceptance; ready for G4 integration into `integration/2d-sim`.
Integration target: integration/2d-sim (NOT merged here)
Integrated HEAD: not integrated
Post-integration verification:
- Re-run `(cd .p0ref && sha256sum -c SitkaLab.Core.dll.sha256)`, `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental`, `node build/2d-gate/module-graph.mjs`, and `tests/tutorial-playtest-polish/run-tutorial-polish.sh <evidence-dir>` directly on integrated HEAD.
- Integrator follow-ups outside Lane A fence (unchanged from R1): route `main.js:550` (`startLessonWoodland`) through the quiet starter-create path; update `tests/screen-polish-ui/drive-screen-polish.mjs` for the 3-page intro and `#learn-open` behaviour; sync `specs/multi-2d-tutorial-part1-v1` (Appendix A.1 / §5.2) with the updated Tutorial 1 copy and intro illustrations (and confirm Basal Area wording if the owner wants an alternate range).
SPEC CONFORMANCE: N/A
```
