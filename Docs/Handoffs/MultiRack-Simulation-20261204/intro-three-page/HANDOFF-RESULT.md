# HANDOFF RESULT — 2D simulator three-page opening introduction

| Field | Value |
|---|---|
| Repository | `https://github.com/jermur788/CCF` |
| Base | `origin/integration/2d-sim` @ `c0fc3484b9adcf0b05f19916143ecce24a6b4b9e` |
| Protected base | `origin/main` @ `bdeb6a324acaf4129c10fb0846faac8b64974360` — untouched |
| Feature branch | `feat/multi-2d-intro-three-page-v1` |
| Reviewed code HEAD | `91a3594e2c22cf2a053d74585d30733365d2a823` |
| Review branch | `review/multi-2d-intro-three-page-v1` @ `9935aba86a1aea4a9f9f688c3d12e60d9f71c9f6` |
| Independent reviewer | Codex GPT-6.2 Sol, effort `medium` (`codex_3/gpt-6.2-sol/medium`) — different family from the Claude builder |
| Final review decision | **INTEGRATION DECISION: APPROVE** (after one bounded repair) |
| Merge state | **Not merged. Not integrated.** Both branches pushed; the owner/Manager decides any merge. |
| Owner packet | Three-page opening introduction (WebP paintings + live HTML/CSS/SVG + bundled Newsreader/Figtree) |

## What was delivered

The standalone 2D simulator (`/multi` in `Tools/MultiRackSitkaP1Lab`) now opens with the approved three-page
introduction:

- a centred 16:9 stage over the dark backdrop, exactly filling 1920×1080 and 1280×720 with no crop or horizontal
  overflow;
- three runtime WebP paintings (`ccf-intro-page-{1,2,3}-2560x1440.webp`) as the only raster art;
- live HTML/CSS/SVG text, buttons, pips, the page 2 dotted loop arrow and the page 3 `.ln` arrow;
- bundled local Newsreader (variable roman + italic, weights 400/500 normal/italic, `opsz` 38/17) and Figtree
  (variable normal, weights 400/500/600/700), with OFL licence texts;
- exact wording, typography and `cqw` positions from `layout-reference.html` / `README-constraints.md`;
- `Begin` closes the intro and reveals the simulator's normal start; the intro never calls `api/multi/*` and changes no
  simulation state;
- the older tutorial opening is suppressed while the painted intro is the startup presentation, while the Learn tab
  still reopens the tutorial introduction by explicit click.

No `painting-source.html` drawing code was ported. No Unity/3D, `Assets/**`, `Packages/**`, `ProjectSettings/**`,
`Docs/Project/**` or Core forestry/financial code was touched. `PlayerApi.cs` and the document CSP are unchanged.

## The CSP constraint and how it was met

`PlayerApi.cs` keeps:

```
default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; connect-src 'self'; …
```

No inline code and no `font-src`:

- paintings are `fetch()`ed same-origin and converted to `data:image/webp` URLs (`img-src data:`);
- fonts are `fetch()`ed as `ArrayBuffer`s, loaded with `new FontFace(...)` and added to `document.fonts` (no
  `@font-face` URL, so the absent `font-src` never blocks them);
- all CSS is one external `multi/intro/intro.css`; `multi.html` still has exactly one module script.

## Branch history (feature)

| Commit | Purpose |
|---|---|
| `27fbf150` | Coordinator task packet |
| `21dd745e` | Implementation: assets, intro module/CSS, routes, embedding, tests |
| `3df68d33` | Builder result |
| `2ae6063c` | Coordinator verification evidence |
| `f4e04498` | Coordinator repair brief |
| `d67c5667` | Repair: durable `introShown` marker, race regression test, contract update |
| `0e1948a9` | Repair result |
| `91a3594e` | Coordinator repair verification evidence (reviewed code HEAD) |
| this commit | Final handoff + `routing-ledger.jsonl` (docs only) |

## Branch history (review)

| Commit | Purpose |
|---|---|
| `3bce2e2b` | Coordinator review brief |
| `59d436fe` | Independent review: **NEEDS CHANGES** (startup-race BLOCKER) |
| `56aac32f` | Coordinator focused re-review brief |
| `9935aba8` | Independent re-review: **APPROVE** |

The review branch is docs-only. It was never merged into the feature branch and no implementation was authored there.

## Gate matrix (observed on the repaired candidate)

| Gate | Exact command (from `Tools/MultiRackSitkaP1Lab`) | Result |
|---|---|---|
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | **PASS** — 0 warnings, 0 errors |
| Module graph | `node build/2d-gate/module-graph.mjs` | **PASS** — 32 modules, acyclic, all reachable from `main.js`, 1 script tag |
| Static contract | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS** — `checks=112 failed=0` |
| Real server + Chromium | `node tests/intro-three-page/run-intro-three-page.mjs <evidence>` | **PASS** — `INTRO-THREE-PAGE PASS viewports=2 pages=3 checks=137`; zero console errors, CSP violations, 404s and external requests |
| Delayed-start race | `node tests/intro-three-page/run-intro-race.mjs <evidence>` | **PASS** — `INTRO-RACE PASS checks=17`; held `api/multi/stand` through Begin, released, tutorial stayed closed, focus stayed on `#map-heading`, Learn still opened page 1 |
| Coordinator independent probe | Fetch-paused `api/multi/stand` | **PASS** — `AFTER {"introOpen":false,"dialogs":[],"focus":"map-heading","tutorialOpen":false}` |
| Fence | `git diff --name-status c0fc3484..HEAD` | **PASS** — only the packet-fenced paths |

Environment: Ubuntu WSL, .NET SDK `8.0.134` (`global.json` 8.0.133 `latestPatch`), Node `v26.14.0`, Chrome for Testing
159 (`ms-playwright/chromium-1255`), pinned `.p0ref` `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

## Asset footprint (actual, verified)

| Asset set | Bytes | KB |
|---|---:|---:|
| Three runtime WebP | 1,800,626 | 1758.4 |
| Three WOFF2 | 299,028 | 292.0 |
| **Runtime total** | **2,099,654** | **2050.4** |
| Two OFL texts (not served) | 8,782 | 8.6 |

| File | SHA-256 |
|---|---|
| `ccf-intro-page-1-2560x1440.webp` | `9a369c2fc563233371c9d20124a457447d8034c90377bc9570a6f1e231d4cbac` |
| `ccf-intro-page-2-2560x1440.webp` | `c3e430e7f16aa523024bfe98da09377b49bf8faef46c6a82db188f9dcbfe30d3` |
| `ccf-intro-page-3-2560x1440.webp` | `522cd28761a137e91a388b8e8b0a12cf1c296b13f5188be0ddff738ab9d409eb` |
| `newsreader-latin-roman.woff2` | `6e4f2958c3a7c4a80acde4e5a679abe7e01bc1e30b92be3c7a8b696ef401d101` |
| `newsreader-latin-italic.woff2` | `5dfcd10d24af8c82927ba57f7983dd997f7b200594c09c35a1b1ed9fc4597506` |
| `figtree-latin.woff2` | `4ba7d3d096695818fe0686be4f1e82c6b05134e18a22260336130335027462dd` |

The three source paintings in `/mnt/c/Users/hp/Documents/CCF-Intro-V1-Handoff/runtime-webp/` match the bundled copies.
No `masters-png/`, `reference-screenshots/` or `painting-source.html` entered the repository. The handoff source folder
was read-only and is unchanged.

## Review findings and adjudication

| Item | Disposition |
|---|---|
| **BLOCKER** — legacy opening takeover after Begin when the first render is delayed | **Fixed** by durable `introShown` + `introActive` fallback; verified by the new delayed-start test and the coordinator probe; re-review APPROVE |
| **MINOR** — OFL line-21 trailing whitespace (`git diff --check`) | **Accepted**: the files are byte-identical to upstream `google/fonts` OFL provenance; repair-only diff has no whitespace error |
| **NON-BLOCKING** — static contract regex still matches an in-memory `\|\|`→`&&` mutant (`andMutant: true`) | **Recorded**: the static check tests source shape; the delayed-start runtime gate exercises `introShown=true`/`introActive=false`, where `&&` would reintroduce the takeover |
| Page 3 shows Back + Begin | **Accepted**: `layout-reference.html`'s `foot()` adds Back for every page after page 1 and Begin on page 3; the reference screenshot and the packet's "copy the footer exactly" rule agree |
| `data-blank-start` asserted unchanged, not removed | **Accepted**: a fresh `--multi-experiment=ma-1` session is a genuine blank start; the intro must leave simulator state untouched |
| `data-intro-error` space-separated `art`/`fonts` | **Accepted** as a faithful reading; the asset-failure path remains untested |
| Other `/multi` browser drivers | **NOT TESTED** (packet-excluded). Drivers that click straight into the map or expect `#tutorial-opening` on a fresh profile will need to dismiss the intro first. Residual integration risk for the owner. |

## Residual risks / NOT TESTED

- Other `/multi` browser drivers were not run (packet-excluded); see above.
- Only two 16:9 desktop viewports (1920×1080, 1280×720) in one headless Chromium; other aspect ratios, Edge and Firefox
  are unverified.
- The `data-intro-error` failure path has no negative test.
- No automated pixel comparison against `reference-screenshots/`; the coordinator/reviewer visual checks are
  representational.
- Core/Corridors/Save suites, 2.5D suites, `compact-frame`, `selftest.sh`, full `build/2d-gate.sh`, Unity and other UI
  drivers were **NOT TESTED — excluded by packet**.
- Dashboard ingestion/publication of this handoff was not verified.

## Clarification returns and unverified completion

- Clarification returns: **0**.
- `unverified_completion` events: **0**; every required gate was re-run by the coordinator and by the independent
  reviewer on the candidate.
- The builder's and reviewer's self-reports were not accepted on their own: the coordinator independently re-ran the
  gates and reproduced the race before and after the fix.

## Next authorised action

The owner/Manager may now decide whether to integrate `feat/multi-2d-intro-three-page-v1` into
`integration/2d-sim`. This session **stops before any merge**. If integration is approved, the owner should decide
separately whether the packet-excluded `/multi` browser drivers need updating to dismiss the intro (click Begin) or
need a test-only bypass.

## Evidence and ledger

- Coordinator evidence: `evidence/coordinator-verification.md`, `evidence/coordinator-repair-verification.md`.
- Builder/repair: `BUILDER-RESULT.md`, `REPAIR-BRIEF.md`, `REPAIR-RESULT.md`.
- Review: `INDEPENDENT-REVIEW.md` on `review/multi-2d-intro-three-page-v1`.
- Routing ledger: `routing-ledger.jsonl` in this folder (portable fallback; T3 Runtime ledger unavailable). It records
  the builder, review, repair and re-review decisions with real UTC timestamps, receipts and gate evidence.
- Screenshots (external, not committed): `/tmp/intro-three-page-evidence-coordinator/`,
  `/tmp/intro-three-page-evidence-repair-coordinator/`, `/tmp/intro-three-page-evidence-rereview/`.

## Unrelated work note

The root `main` checkout used for fetching had pre-existing untracked files unrelated to this task; they were not
touched. The task worktrees are clean.

## Verification commands (reproducible)

```bash
export DOTNET_ROOT=/home/jer/.dotnet
export PATH=/home/jer/.dotnet:/home/jer/.local/share/vite-plus/bin:$PATH
cd /home/jer/Development/CCF-worktrees/intro-3page/Tools/MultiRackSitkaP1Lab

dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
node build/2d-gate/module-graph.mjs
node tests/intro-three-page/check-intro-contract.mjs
node tests/intro-three-page/run-intro-three-page.mjs /tmp/intro-three-page-evidence
node tests/intro-three-page/run-intro-race.mjs /tmp/intro-three-page-evidence
```
