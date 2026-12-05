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

## 8. Witness summary

| Count | Baseline 9ece9c51 | HEAD 757efc99 |
|---|---|---|
| ui-smoke-multiarea | 298 pass / 2 fail (M09, J99 TypeError) | 298 pass / 4 fail (M09, J01, J02, J99 area-switch) — same as harness-only on base product |
| intro static contract | n/a (new checks) | 120 / 0 |
| chapter2.test.mjs | — | 40 PASS |
| Core.Tests / Phase1.Save.Tests (trunk G2) | — | 404/404, 104/104 |
| Edge: Start Guided Tutorial during a held start-up read | blank map, 0 crowns, choice dropped | 252 crowns, Step 1, one POST |
| Edge: errors after intro dismissal | 0 | 0 |
