# Coordinator verification — three-page opening introduction

| Field | Value |
|---|---|
| Candidate branch | `feat/multi-2d-intro-three-page-v1` |
| Base | `c0fc3484b9adcf0b05f19916143ecce24a6b4b9e` (`origin/integration/2d-sim`) |
| Builder candidate | `3df68d33b4abd1d3cd8b52c9f2119452cac87cae` (implementation `21dd745e`, docs `3df68d33`) |
| Verification clock | 2026-12-04T21:5x–22:0x UTC |
| Environment | Ubuntu WSL; .NET SDK 8.0.134 (global.json 8.0.133, latestPatch); Node v26.14.0; Chrome for Testing 159 (`ms-playwright/chromium-1255`), headless; `.p0ref` pinned `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| Method | Coordinator re-ran every packet gate on the actual worktree; inspected the diff, the test code and the rendered PNGs. This is verification evidence, not the independent review verdict. |

## Gates re-run by the coordinator

| Gate | Exact command | Observed result |
|---|---|---|
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | **PASS** — `Build succeeded. 0 Warning(s) 0 Error(s)` (13.96 s) |
| Module graph | `node build/2d-gate/module-graph.mjs` | **PASS** — `32 modules, acyclic, all reachable from main.js, 1 module script tag`; `intro/intro.js` in the topological order |
| Static contract | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS** — `INTRO-CONTRACT-SUMMARY checks=110 failed=0` |
| Real server + browser | `node tests/intro-three-page/run-intro-three-page.mjs /tmp/intro-three-page-evidence-coordinator` | **PASS** — `INTRO-THREE-PAGE PASS viewports=2 pages=3 checks=137`, exit 0; server stopped cleanly on SIGINT |
| Fence | `git diff --name-status c0fc3484..HEAD` | **PASS** — only the packet-fenced paths (UI intro module/styles/fonts/WebP, `MultiRoutes.cs`, `SitkaP1.Ui.csproj`, `main.js`, `multi.html`, `tutorial/runner.js`, tests, handoff docs) |
| Handoff integrity | `sha256sum /mnt/c/Users/hp/Documents/CCF-Intro-V1-Handoff/runtime-webp/*.webp` | **PASS** — `9a369c2f…`, `c3e430e7…`, `522cd287…` match the pins |

Excluded by the packet and **NOT TESTED**: Core/Corridors/Save suites, 2.5D suites, `compact-frame`, `selftest.sh`, full
`build/2d-gate.sh`, Unity, and the other `/multi` browser drivers.

## Browser evidence (coordinator run)

`/tmp/intro-three-page-evidence-coordinator/`:

- `intro-1920x1080-page-{1,2,3}.png`, `intro-1920x1080-after-begin.png`
- `intro-1280x720-page-{1,2,3}.png`, `intro-1280x720-after-begin.png`

The coordinator viewed the 1920×1080 pages 1–3 and the 1280×720 page 3. They match the approved layout: page 1 title,
principles and stage labels; page 2 five steps with the dotted loop; page 3 `Scenario One` title, `.ln` arrow, initial /
key-idea / target columns, pips and Back/Begin. Newsreader and Figtree render correctly.

## Deviation adjudication

1. **Page 3 shows Back + Begin.** The packet's footer snippet said "Begin only", but `layout-reference.html`'s
   `foot(pg,text)` adds Back for every `pg > 1` and then Begin for page 3; the reference screenshot also shows both.
   The packet also says to take the footer exactly from `screens()`. **Accepted: Back + Begin is the reference
   behaviour.**
2. **`data-blank-start` is asserted unchanged, not removed.** A fresh `--multi-experiment=ma-1` session keeps
   `data-blank-start="true"` until the player chooses New/Load/a tutorial woodland; the intro must leave simulator
   state untouched. The coordinator observed `true` before and after Begin at both viewports, and the after-Begin
   screenshot shows the normal "Create a new woodland, load a save, or open Learn to begin" start. **Accepted: the
   original assertion was wrong for this session; the test now proves the intro changes no simulator state.**
3. **`data-intro-error` uses space-separated `art`/`fonts`.** A faithful reading of the packet's `art|fonts`.
   Not exercised by a negative test. **Accepted as a residual gap.**
4. **Other `/multi` browser drivers were not run.** The intro is a modal on every fresh load and suppresses the old
   tutorial opening. Drivers that click straight into the map or expect `#tutorial-opening` on a fresh profile will
   need to dismiss the intro (click Begin) or a test-only bypass. The packet excludes those suites. **Recorded as a
   residual integration risk for the reviewer and owner; not a gate failure in this packet.**

## Explicit limits

- Only Chrome for Testing 159 (headless Linux) was used; Edge/Firefox were not checked.
- Only 1920×1080 and 1280×720 (both exactly 16:9) were checked; other aspect ratios rely on the `min()` stage formula.
- No pixel-difference comparison against `reference-screenshots/`; the coordinator's visual check is representational.
- The `data-intro-error` failure path has no negative test.
- This evidence does not replace the independent review, and no integration/merge is claimed.
