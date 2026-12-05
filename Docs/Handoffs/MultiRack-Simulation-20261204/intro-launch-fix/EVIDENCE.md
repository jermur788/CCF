# Evidence — intro/launch fix (feat/multi-2d-intro-launch-fix-v1)

All raw logs, screenshots and scripts are in `/home/jer/Development/CCF-IntroLaunchFix-Evidence-20261205` (outside the
repository). Capability URLs and ports are masked in every transcript. Toolchain: `DOTNET_ROOT=/home/jer/.dotnet`, SDK 8.0.134,
Linux node v26.13.1, Windows node v26.13.1, Microsoft Edge 158.0.4370.45 (Windows). Host load was below 1 during all gates.

## 1. Baseline capture (unmodified base 9ece9c51) — `baseline/`

```text
$ dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj        -> 0 Warning(s) 0 Error(s)
$ NODE=$(command -v node) bash tests/ui-smoke-multiarea.sh <ev>
FAIL M09 all 21 required inline SVG <defs> IDs exist in served multi HTML
FAIL J99 the page witness ran to the end (exit 1) with nothing on stderr
    http://127.0.0.1:<port>/s/<capability>/multi/intro/intro.js:100
      dialog.dataset.introActive = 'true';
    TypeError: Cannot set properties of undefined (setting 'introActive')
        at initIntro (…/multi/intro/intro.js:100:30)
        at …/multi/main.js:2381:3
OVERALL: FAIL (298 passed, 2 failed)
```

M09 detail: of its 21 IDs only `ccf-log` is missing from `multi.html`. `git log -S'id="ccf-log"'` gives 526a7196, "Lane E repair 1 —
F-006: … legacy #ccf-log symbol removed".

## 2. Real-browser reproduction at the base (out-of-repo CDP driver, Windows node + Edge) — `edge/out-b*`

Each scenario ran against its own fresh WSL server (scratch fixture, isolated XDG):

1. Wait for the painted intro.
2. Next, Next, Begin.
3. Record the state.
4. Learn → choice page → Start Guided Tutorial.
5. Record the state at +1 s and +10 s.
6. Click New.

Each recorded state includes exceptions, console errors, the alert strip, open dialogs, busy, blank start, crowns and the step.

| Scenario (base) | After Begin | After Start Guided Tutorial (+10 s) |
|---|---|---|
| fresh profile 1280x720 Debug (`base1`) | no dialog, alert "", 0 errors | 252 crowns, Step `observe`, New opens its dialog |
| 1920x1080, 1536x730, 1280x577, 1093x560 | same | same |
| 900x600 | same | same; `#woodland-open` covered by `status-cash-value` (narrow layout, base) |
| Release build, 1920x1080 and Begin before first render | same | same |
| headed Edge (visible window, inner 1128x947) | same | same |
| saved progress: lesson 01 at step `crop`; opening `none`; reload in same session | same | same (starter created or kept) |
| **held first `api/multi/stand` 15 s, Begin at 0 s (`bs-slowboot`)** | blank, busy, empty Learn pane | **blank start, 0 crowns, Step 1 card with "Create the starter woodland"** (choice dropped) |
| slow `woodland/new` 6 s (`bs-slownew`) | same | loading note, then 252 crowns |

No scenario produced a page exception, console error, CSP violation, 4xx/5xx, JavaScript dialog or alert text after Begin.

## 3. Fixed build, same driver — `edge/out-f1-*`

> **Review correction:** `out-f1-slowboot/06-guided-1s.png` shows the fixed build **during** the held read: 0 crowns, an
> empty Learn pane and only the generic start prompt. The loading note was **not** visible then (the step card needs a
> woodland read). The handoff's earlier claim that it was is withdrawn. See §9 for the repair.

`fast`, `hd`, `reload`, `ch1mid`, `slownew`: unchanged good results. **`slowboot`: 252 crowns, Step `observe`, no retry
button.** Learn: title "How would you like to start?", choices `Start Guided Tutorial | Just Show Me the Controls | Explore on My
Own`, no counter. Page 2 probe in every run: `{"shown":true,"svg":0,"path":0,"polygon":0,"artLoaded":2560}`.

## 4. Harness-only check (stand-in `dataset` + base product code) — `smoke-harness1/`

```text
FAIL M09 all 21 required inline SVG <defs> IDs exist in served multi HTML
FAIL J01 timed out waiting for the first view (Area A, 171 rows)
FAIL J02 the served page starts with shape-aware GET api/multi/stand then GET api/multi/view on 2-area MA-1 :: [multi/intro/art/… ×3, multi/intro/fonts/… ×3, api/multi/stand, api/multi/view, api/multi/woodland/inspection/current]
FAIL J99 … TypeError: Cannot read properties of null (reading 'querySelectorAll')   (byId('area-switch'), page-witness.mjs:457)
OVERALL: FAIL (298 passed, 4 failed)
```

The same four failures appear at HEAD, so they come from the base. Origins: blank start 56e05607, painted intro 21dd745e,
`area-switch` removed by 7309c0ab.

## 5. Mutation check for the Fix 1 gate — `edge/tpm`, `mutant/`

I put the base guard `if (!starter || !state.view || state.busy || state.batch || state.queueRunning) return;` back at the
top of `createStarterQuietly`, rebuilt, and ran `--phase slowboot` at 1280x720:

```text
FAIL [1280x720] RUN driver completed: timed out waiting for starter woodland after the held start-up read
FAIL [1280x720] tutorial polish (slowboot): 0/1 gates
```

Then I restored the fixed file (byte copy) and rebuilt.

## 6. Gates at HEAD 757efc994a776e9f7527686ea122ac655c4b63cf — `gates/`, `trunk-gate-browser*`

```text
$ dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release
    0 Warning(s)
    0 Error(s)                                                   exit 0
$ node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs gates/2-module-graph.json
MODULE-GRAPH PASS: 32 modules, acyclic, all reachable from main.js, 1 module script tag   exit 0
$ NODE=$(command -v node) bash tests/ui-smoke-multiarea.sh gates/3-smoke-ev
FAIL M09 … / FAIL J01 … / FAIL J02 … / FAIL J99 … (area-switch)
OVERALL: FAIL (298 passed, 4 failed)                             exit 1
$ node Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs
INTRO-CONTRACT-SUMMARY checks=120 failed=0                       exit 0
$ node Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-three-page.mjs gates/intro-three-page-ev
PASS route … (6 asset routes) … then Error: Timeout waiting for Chromium CDP   exit 1   (no Linux Chromium: NOT RUN)
$ node Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-race.mjs gates/intro-race-ev
PASS server stopped cleanly on SIGINT; INTRO-RACE ERROR Error: Timeout waiting for Chromium CDP   exit 1   (NOT RUN)
$ bash Tools/MultiRackSitkaP1Lab/tests/tutorial-playtest-polish/run-tutorial-polish.sh gates/tutorial-polish-linux-ev
STOP: browser not found at /usr/bin/chromium (set EDGE)           exit 2   (NOT RUN)
$ node Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs
40 tutorial-planting assertions PASS                             exit 0
$ bash Tools/MultiRackSitkaP1Lab/build/2d-gate.sh --p0ref-dir /home/jer/Development/CCF-Recovery-20261205/p0ref-seed --browser trunk-gate-browser
GATE G0 PASS
GATE G1 PASS (P0 REFERENCE: PRE-SEEDED VERIFIED 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3)
G2: Core.Tests PASS (404/404 passed, 0 failed)
G2: Phase1.Save.Tests PASS (104/104 passed, 0 failed)
OVERALL: FAIL (298 passed, 4 failed)      [ui-smoke-multiarea inside G2]
GATE G2 FAIL
GATE G3 NOT RUN … GATE G7 NOT RUN, GATE B NOT RUN
NETWORK ISOLATION: PROVEN
VERDICT: FAIL (exit=1)
$ git diff --check   -> clean;   git status --short -> empty
```

## 7. Tutorial-polish driver on Windows Edge at HEAD — `edge/tp-head/run.log`

The driver was run directly: Windows `node.exe`, `EDGE=msedge.exe`, one fresh WSL server per viewport × phase, the same
matrix as `run-tutorial-polish.sh`.

```text
PASS [1920x1080] G0 … page 2: svg=0, path=0, polygon=0, .over=0, steps=5 | after Begin: open dialogs=[], alert="", busy=false,
     buttons woodland-open:ok saves-open:ok learn-open:ok | Saves opened/closed=true/true, New opened/closed=true/true | errors=0+0, CSP=0+0, 404/5xx=0+0
PASS [1920x1080] G1 … title="How would you like to start?", 3 choices, page counter=false, Next=false, Back=false, focus=guided, overflow=false
PASS [1920x1080] G2 … first crown 320 ms after the click; woodland-dialog visible frames=0; crowns=252, racks=2, seed=20261130, step=observe; errors=0
FAIL [1920x1080] G3 … Step 1 prompt="Walk the plot and read the stand numbers." promptExact=NO … Step 5 valuable=NO   (pre-existing copy drift)
PASS [1920x1080] G6 … Saves 1/1, New 1/1; step=observe, crowns=252, busy=false; errors=0
PASS [1920x1080] G4 … (a) guard 409 / (b) dropped connection / (c) retry reachable -> ok
PASS [1920x1080] G5 … start-up reads held=1; at the choice: woodland read=false, busy=true; woodland/new POSTs while held=0, after release=1;
     step=observe, crowns=252, racks=2, seed=20261130, retry=false; errors=0
(1280x720: identical verdicts — G0 G1 G2 G4 G5 G6 PASS, G3 FAIL)
```

Screenshots: `edge/tp-head/intro-page2-no-loop-arrow-1920x1080.png`, `after-intro-dismissal-1920x1080.png`,
`learn-start-choice-1920x1080.png`, `slowboot-tutorial-start-1280x720.png`. The base failure is `edge/out-bs-slowboot/07-guided-10s.png`.

> §7's G5 asserted only the eventual single create after a 1.5 s hold. It is superseded by §9.

## 8. Witness summary

| Count | Baseline 9ece9c51 | HEAD 757efc99 |
|---|---|---|
| ui-smoke-multiarea | 298 pass / 2 fail (M09, J99 TypeError) | 298 pass / 4 fail (M09, J01, J02, J99 area-switch) — same as harness-only on base product |
| intro static contract | n/a (new checks) | 120 / 0 |
| chapter2.test.mjs | — | 40 PASS |
| Core.Tests / Phase1.Save.Tests (trunk G2) | — | 404/404, 104/104 |
| Edge: Start Guided Tutorial during a held start-up read | blank map, 0 crowns, choice dropped | 252 crowns, Step 1, one POST |
| Edge: errors after intro dismissal | 0 | 0 |

## 9. Review repair 1 (code HEAD a57856f743e3a4994f7dc09dde8c081fc99e9377) — `repair1/`

Windows `node.exe` with `EDGE=msedge.exe` (Edge 158), one fresh WSL Debug server per viewport and phase (same as §7).
Raw logs and screenshots: `repair1/edge/r1-*` (copied from `%TEMP%\ccf-ilf\r1-*`). Static gates: `repair1/gates/`.

```text
$ dotnet build … -c Debug / -c Release        -> 0 Warning(s) 0 Error(s) (both, exit 0)
$ node build/2d-gate/module-graph.mjs …       -> MODULE-GRAPH PASS: 32 modules, acyclic, all reachable from main.js, 1 module script tag
$ node tests/intro-three-page/check-intro-contract.mjs   -> INTRO-CONTRACT-SUMMARY checks=127 failed=0
$ node tests/tutorial-planting/chapter2.test.mjs        -> 40 tutorial-planting assertions PASS

# r1-slowboot-final (final driver), --phase slowboot
PASS [1920x1080] G5 … pending 1.5 s after the choice: woodland read=false, busy=true, dialog still open=false, dock active=true,
     card=pending, loading note shown/top=true/true "Setting up the tutorial woodland…" (status), retry shown=false, POSTs=0 -> ok |
     timeout: wait note after 30166 ms (want >= 30000), read still held (woodland read=false), card=expired, note shown=true (alert),
     loading note gone=true, button "Create the starter woodland" shown/top/enabled=true/true/true, POSTs=0 -> ok |
     recovery click (read still held): card=pending, loading shown=true, POSTs=0 -> ok |
     woodland/new POSTs while held=0, after release (+2 s)=1; starter drawn within 60 s=true; after: step=observe, crowns=252,
     racks=2, seed=20261130, retry=false, wait note=false -> ok | loading-note frames=1893, woodland dialog visible frames=0;
     errors=0, CSP=0, 404/5xx=0
PASS [1280x720]  G5 … identical verdicts; wait note after 30138 ms; loading-note frames=1894
OVERALL PASS

# r1-mainrec, --phase main and recovery (the G0 code is the final code)
PASS [1920x1080] G0 … page 2: shown=true, painting box=true, decoded=true, complete=true, natural=2560x1440 (want 2560x1440),
     src=data:image/webp;base64…, svg=0, path=0, polygon=0, .over=0, steps=5 | after Begin: … alert="", busy=false …
PASS [1920x1080] G1, G2 (first crown 325 ms), G6;  FAIL G3 (pre-existing copy drift, unchanged);  PASS G4
PASS [1280x720]  G0 (decoded=true, natural=2560x1440), G1, G2 (288 ms), G6;  FAIL G3 (unchanged);  PASS G4

# Mutation: the new driver's G5 against the REVIEWED runner.js (757efc99), Debug rebuilt, 1280x720 (r1-g5-reviewed2)
FAIL [1280x720] G5 … pending: dock active=false, card=null, loading note shown/top=false/false, POSTs=0 -> NO |
     timeout: wait note after null ms, note shown=false, button shown/top/enabled=false/false/false, POSTs=0 -> NO |
     recovery click: card=null, POSTs=-1 -> NO | woodland/new POSTs while held=0, after release (+2 s)=0;
     starter drawn within 60 s=false; after: step=observe, crowns=0, racks=2, seed=null, retry=true -> NO | loading-note frames=0
(first attempt r1-g5-reviewed threw at the settle wait before printing; the driver now records it as settled=false)
restored repaired runner.js (sha256 matches); Debug rebuilt 0 Warning(s) 0 Error(s)

# Mutation: page 2 painting never receives a source (injected src setter; no network error), --phase main, 1920x1080
old driver (b0741329):  PASS [1920x1080] G0 … page 2: shown=true, painting=true, svg=0, …
new driver:             FAIL [1920x1080] G0 … page 2: shown=true, painting box=true, decoded=false, complete=true, natural=0x0 (want 2560x1440)

# At HEAD a57856f7 (repair1/gates/6-*)
$ NODE=$(command -v node) bash tests/ui-smoke-multiarea.sh <ev>
FAIL M09 / FAIL J01 / FAIL J02 / FAIL J99            OVERALL: FAIL (298 passed, 4 failed)   exit 1   (same four as at 757efc99)
$ bash build/2d-gate.sh --p0ref-dir /home/jer/Development/CCF-Recovery-20261205/p0ref-seed --browser repair1/trunk-gate-browser
ERROR [G0]: working tree is dirty (see g0-dirty.txt)   GATE G0 FAIL, G1–G7 and B NOT RUN, VERDICT: REFUSED (exit=2)
     -> builder error: BUILDER-HANDOFF.md was being edited during the run. Re-run on the clean tree below.
$ bash build/2d-gate.sh --p0ref-dir /home/jer/Development/CCF-Recovery-20261205/p0ref-seed --browser repair1/trunk-gate-browser-2   (HEAD a8a2c9f4, clean)
GATE G0 PASS
GATE G1 PASS (P0 REFERENCE: PRE-SEEDED VERIFIED 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3)
G2: Core.Tests PASS (404/404 passed, 0 failed)
G2: Phase1.Save.Tests PASS (104/104 passed, 0 failed)
OVERALL: FAIL (298 passed, 4 failed)      [ui-smoke-multiarea inside G2]
GATE G2 FAIL;  GATE G3–G7, B NOT RUN;  NETWORK ISOLATION: PROVEN;  VERDICT: FAIL (exit=1)   (same stop as at 757efc99)
P0 DLL after the gate: 9a99f781…e1934b3; git status clean; no process left running
```

Screenshots: `slowboot-pending-{1920x1080,1280x720}.png` (dock: lesson title + "Setting up the tutorial woodland…"),
`slowboot-timeout-{…}.png` (dock: the "page was still loading" note + "Create the starter woodland"), and
`slowboot-tutorial-start-1280x720.png` (Step 1 in the starter woodland). Storage triage before the gates: 0
stornvme/disk/Ntfs events in 30 min, C: free 24.1 GB, P0 DLL 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3.

## 10. Review repair 2 (test-only; base HEAD 6af9bae8, product code unchanged since a57856f7) — `repair2/`

Round-2 review (`INDEPENDENT-REVIEW-R2.md`, Medium): the repaired G5 had dropped the in-time case, where the read finishes
before the deadline and the original Guided click creates the woodland by itself. Only `drive-tutorial-polish.mjs` changed.
G5 now runs two sub-cases on two page loads within `--phase slowboot`:

1. **In-time release (load 1, fresh session).** The read is held. The pending check is the same as before. The read is
   released about 2 s after the click, with no further click. Sub-case 1 requires:
   - the starter drawn in under 30 s;
   - exactly 1 POST, still 1 after another 2 s;
   - zero sampled frames with a retry button or a wait note (new per-frame counters in the start probe);
   - the loading note gone;
   - Step `observe`, 2 racks, seed 20261130;
   - zero errors, CSP violations and 404/5xx responses.
2. **Between the sub-cases.** The page replaces the starter with the same recipe under seed 20261131. A read that returns
   the starter itself would make the tutorial keep it and post nothing. The page then clears `ccf.multi.tutorial.v1` and
   goes to `about:blank`, the hold is re-armed (POST counter back to 0), and the page navigates again.
3. **Timeout + recovery (load 2).** Pending, the real 30 s expiry, the usable retry with the read held and 0 POSTs, then
   release, exactly 1 create and Step 1. *Correction (review repair 3): this first said these were "all the previous G5
   assertions, unchanged". They were not. Repair 2 discarded the audit after the reset POST and after load 2's
   introduction opened, so load 2's start-up errors went unchecked. Its post-release wait also accepted any woodland, so
   the 2 s duplicate-create wait could start before the starter was drawn. The "errors=0, CSP=0, 404/5xx=0" figures below
   cover only the retained windows. Both are restored in §11.*

Windows `node.exe` with `EDGE=msedge.exe` (Edge 158) ran against one fresh WSL Debug server per viewport and phase.
Raw logs are in `repair2/edge/r2-*`.

```text
# r2-slowboot, --phase slowboot
PASS [1920x1080] G5 … SUB-CASE 1 in-time release (load 1, fresh session): reads held=1 | pending 1.5 s after the choice:
     woodland read=false, dock active=true, card=pending, loading note shown/top=true/true … (status), retry shown=false, POSTs=0 -> ok |
     released 2165 ms after the choice (want < 30000), no further click; starter drawn=true at 3026 ms (want < 30000);
     woodland/new POSTs while held=0, after release (+2 s)=1 (want 1); retry-button frames=0, wait-note frames=0,
     loading-note frames=171, woodland dialog visible frames=0; after: step=observe, crowns=252, racks=2, seed=20261130,
     retry=false, loading note=false, wait note=false; errors=0, CSP=0, 404/5xx=0 -> ok ||
     between: non-starter woodland (HTTP 200, seed 20261131), tutorial progress cleared=true, about:blank, second page load -> ok ||
     SUB-CASE 2 timeout + recovery (load 2): reads held=1 | pending … POSTs=0 -> ok | timeout: wait note after 30201 ms,
     card=expired, note shown=true (alert), button shown/top/enabled=true/true/true, POSTs=0 -> ok | recovery click (read
     still held): card=pending, POSTs=0 -> ok | POSTs while held=0, after release (+2 s)=1; step=observe, crowns=252, racks=2,
     seed=20261130, retry=false -> ok | errors=0, CSP=0, 404/5xx=0
PASS [1280x720]  G5 … sub-case 1: released 2058 ms, drawn at 2892 ms, POSTs 0 -> 1, retry/wait-note frames 0/0 -> ok ||
     between -> ok || sub-case 2: wait note after 30140 ms, recovery POSTs 0, final 1, Step observe, 252 crowns -> ok

# Mutation (outside the repo): the original click ignores a SUCCESSFUL wait; only the retry button may post afterwards
#   starterButton: click -> { ui.mutantRetry = true; createStarterQuietly(...) }
#   createStarterQuietly: `if (!ready) return;`  ->  `if (!ready || !ui.mutantRetry) return;`
# Debug rebuilt (0/0), --phase slowboot, 1280x720 (r2-mutant)
FAIL [1280x720] G5 … SUB-CASE 1 …: released 2033 ms after the choice, no further click; starter drawn=false at null ms;
     woodland/new POSTs while held=0, after release (+2 s)=0 (want 1); retry-button frames=1295, wait-note frames=0;
     after: step=observe, crowns=0, seed=null, retry=true -> NO ||
     between -> ok || SUB-CASE 2 …: wait note after 30057 ms … recovery POSTs=0 … after release (+2 s)=1; step=observe,
     crowns=252, seed=20261130 -> ok
restored real runner.js: sha256 7573e3da13ae0eb87f4cbc764fe119c63214d678814a4abce4dcf7e7d5454cbe matches the saved copy and HEAD's blob
Debug rebuilt 0 Warning(s) 0 Error(s); then the main/recovery runs and the gates below

# r2-mainrec, --phase main and recovery (real runner.js)
[1920x1080] PASS G0 (decoded=true, natural=2560x1440), G1, G2 (first crown 277 ms), G6; FAIL G3 (pre-existing copy drift); PASS G4
[1280x720]  PASS G0 (decoded=true, natural=2560x1440), G1, G2 (309 ms), G6;             FAIL G3 (unchanged);             PASS G4

# repair2/gates/summary.txt
$ dotnet build … -c Release                                  -> 0 Warning(s) 0 Error(s), exit 0
$ node tests/intro-three-page/check-intro-contract.mjs       -> INTRO-CONTRACT-SUMMARY checks=127 failed=0
$ node tests/tutorial-planting/chapter2.test.mjs             -> 40 tutorial-planting assertions PASS
$ NODE=$(command -v node) bash tests/ui-smoke-multiarea.sh   -> FAIL M09 / J01 / J02 / J99; OVERALL: FAIL (298 passed, 4 failed)  (unchanged)
$ git diff --check                                           -> clean
strays: no sitkap1-ui / smoke / witness process left; P0 DLL 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3
```

Screenshots: `slowboot-intime-pending-{1920x1080,1280x720}.png` shows the dock pending on load 1.
`slowboot-intime-step1-{…}.png` shows Step 1 in the 252-crown starter woodland, created by the original click alone.
The timeout and recovery captures keep their earlier names.

## 11. Review repair 3 (test-only; base HEAD 43a817f8, product code unchanged since a57856f7) — `repair3/`

Round-3 review (`INDEPENDENT-REVIEW-R3.md`): Medium, G5 discarded load 2's start-up audit; Low, the duplicate-create
window could start before the starter was drawn. Only `drive-tutorial-polish.mjs` changed. The slow-boot audit is now
cumulative, from before the first navigation to the end of sub-case 2, with nothing removed. It also counts every other
HTTP 4xx and the 400/409 network console lines. The 2 s no-second-create window starts when the lesson's starter
(seed 20261130, 2 racks, visible crowns, step card, not busy) is observed, lasts >= 2000 ms, and samples the POST count
every 100 ms. Every sample must be 1. Raw logs and JSON are in `repair3/edge/`. The mutant driver copies and diffs are in
`repair3/mutant/`.

```text
# r3-slowboot, --phase slowboot, real driver (sha256 00b19500…2b9f before and after all runs)
PASS [1920x1080] G5 … sub-case 1: released 2124 ms, starter observed at 3288 ms, no further click; window 2073 ms, POSTs at
     observation 1, min/max over 20 samples 1/1 -> ok; load 1 audit 0/0/0/0/0 -> ok || between (HTTP 200, seed 20261131),
     between audit (kept) 0/0/0/0/0 -> ok || sub-case 2: wait note after 30092 ms, recovery POSTs 0, window 2070 ms 1/1,
     final POSTs 1, Step observe, 252 crowns -> ok; load 2 audit 0/0/0/0/0 || CUMULATIVE audit, both page loads, nothing
     discarded: errors=0, CSP=0, 404/5xx=0, other 4xx=0, 400/409 console=0 -> ok
PASS [1280x720]  G5 … sub-case 1: released 2071 ms, observed at 3138 ms, window 2058 ms 1/1 || sub-case 2: expiry 30134 ms,
     window 2085 ms 1/1, final POSTs 1 || CUMULATIVE 0/0/0/0/0 -> ok

# Mutation (i), F1: injected at document start of page load 2 only: console.error, an uncaught exception, an inline style
# (CSP style-src 'self'), and fetch of multi/mutant-missing-asset.js (404). 1280x720.
round-3 driver 43a817f8 + injection (r3-m1-old):  PASS [1280x720] G5 … final audit issues=[], csp=[], bad=[]   <- discarded
repaired driver + injection (r3-m1-new):          FAIL [1280x720] G5 … load 1 audit 0/0/0/0/0 -> ok; between 0/0/0/0/0 -> ok;
     load 2 audit: errors=3, CSP=1, 404/5xx=1, other 4xx=0, 400/409 console=0
     CUMULATIVE audit, both page loads, nothing discarded: errors=3, CSP=1, 404/5xx=1 … -> NO
     load 2 entries: "MUTANT injected start-up console error"; "Error: MUTANT injected start-up exception";
     "Failed to load resource: … 404 (Not Found)"; CSP "Applying inline style violates … 'style-src 'self''";
     "404 …/multi/mutant-missing-asset.js"

# Mutation (ii), F2: a second woodland/new POST fired from the page inside sub-case 2's window. 1280x720 (r3-m2-new)
MUTANT M2: second woodland/new POST fired 1531 ms into the observation window
FAIL [1280x720] G5 … sub-case 1 window 2074 ms 1/1 -> ok || sub-case 2: starter observed=true; no-second-create window
     2075 ms from that moment (want >= 2000), POST count at observation=1, min/max over 20 samples=1/2 (want 1/1) -> NO;
     after release (+2 s from the starter)=2 -> NO; CUMULATIVE … other 4xx=1, 400/409 console=1 -> NO
No repo file was mutated; the mutants are driver copies outside the repository. The real driver hash was checked before the gates.

# r3-mainrec, --phase main and recovery (real driver), unchanged results
[1920x1080] PASS G0, G1, G2, G6; FAIL G3 (pre-existing copy drift); PASS G4
[1280x720]  PASS G0, G1, G2, G6; FAIL G3 (unchanged);               PASS G4

# repair3/gates
$ node tests/intro-three-page/check-intro-contract.mjs       -> INTRO-CONTRACT-SUMMARY checks=127 failed=0
$ node tests/tutorial-planting/chapter2.test.mjs             -> 40 tutorial-planting assertions PASS
$ NODE=$(command -v node) bash tests/ui-smoke-multiarea.sh   -> FAIL M09 / J01 / J02 / J99; OVERALL: FAIL (298 passed, 4 failed)  (unchanged)
$ git diff --check                                           -> clean
strays: no sitkap1-ui / smoke / witness / driver process left; P0 DLL 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3
```
