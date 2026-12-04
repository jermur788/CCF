# TASK PACKET — 2D Simulator: Three-Page Opening Introduction (runtime WebP + live text)

| Field | Value |
|---|---|
| Manager / coordinator | DeepSeek V4.1 Flash (read-only coordination, worktree setup) |
| Primary builder | Claude Sonnet 5.5, effort `high` (T3 provider `claudeAgent`) |
| Fallback builder | Claude Opus 5.5, effort `high` |
| Off-list fallback | STOP and ask the owner (do not improvise a route) |
| Independent reviewer | fresh, separate read-only thread, different model family (Codex GPT-6.2 Sol `medium`) |
| Repository | `https://github.com/jermur788/CCF` |
| Worktree (sole writer) | `/home/jer/Development/CCF-worktrees/intro-3page` |
| Branch | `feat/multi-2d-intro-three-page-v1` |
| Base (`origin/integration/2d-sim`) | `c0fc3484b9adcf0b05f19916143ecce24a6b4b9e` |
| Review branch (reviewer only) | `review/multi-2d-intro-three-page-v1` |
| Read-only handoff source | `/mnt/c/Users/hp/Documents/CCF-Intro-V1-Handoff` (`C:\Users\hp\Documents\CCF-Intro-V1-Handoff`) |
| Verification tier | Release build + module graph + targeted real-server headless browser/asset checks |
| Task class | Approved bounded implementation packet; design defaults pre-settled by the owner |

You are the ONLY writer of this worktree. Do not touch any other checkout or branch. Do not merge, do not push to
`integration/2d-sim`, do not touch `origin/main`, and do not create the review branch.

**First action:** `cd /home/jer/Development/CCF-worktrees/intro-3page` and run `pwd && git status --short --branch`.
If the worktree is not at branch `feat/multi-2d-intro-three-page-v1` / HEAD `c0fc3484`, stop and report.

## Objective

Replace the standalone 2D simulator's opening presentation with Fable's approved three-page introduction built from:

- the three runtime WebP paintings in the handoff folder (not the PNG masters, not the reference screenshots);
- live HTML/CSS/SVG text, buttons, pips, the page 2 dotted loop arrow and the page 3 straight arrow;
- bundled local Newsreader (variable roman + italic) and Figtree (variable normal) WOFF2 files;
- the exact wording and typography in `layout-reference.html` / `README-constraints.md`.

`painting-source.html` is provenance only: **do not port its drawing code**. No Unity/3D files, no `Assets/**`, no
Core forestry or financial maths, and the opening must never call a simulation API.

## The one thing to understand before you code (verified by the coordinator)

The document CSP is in `src/Ui/PlayerApi.cs`:

```
default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; connect-src 'self';
base-uri 'none'; form-action 'none'; frame-ancestors 'none'
```

`PlayerApi.cs` is **outside your fence**. Do not edit it and do not ask for an exception. Work within the policy:

1. **Images:** `img-src data:` only. Do not put a `.webp` URL in `src`. `fetch()` each WebP route (allowed by
   `connect-src 'self'`), convert the blob with `FileReader.readAsDataURL`, then set `img.src` to the
   `data:image/webp;base64,…` URL. This is the same pattern already used by `tutorial/curriculum.js` for PNGs.
2. **Fonts:** there is no `font-src`, so it falls back to `default-src 'none'`; a normal `@font-face { src: url(…) }`
   is blocked. The coordinator verified in this exact Chromium that `new FontFace(family, arrayBuffer, …)` +
   `document.fonts.add` **is allowed** because no font URL is fetched. Fetch each WOFF2 as an `ArrayBuffer`, build a
   `FontFace`, `await face.load()`, `document.fonts.add(face)`. Do **not** add `@font-face` URL rules.
3. **Styles:** `style-src 'self'` allows an external stylesheet but blocks `<style>` blocks and `style=""` attributes.
   Put all intro CSS in `multi/intro/intro.css` and link it from `multi.html`. Use classes, not inline styles.
4. **Scripts:** `script-src 'self'` allows external modules only. `multi.html` must keep exactly **one** script tag
   (`<script type="module" src="multi/main.js"></script>`); wire the intro by importing a module from `main.js`.

Do not add Google Fonts `<link>`s, external images, `@import`, or any network request other than same-origin
`fetch()` of the bundled routes.

## Authorised write fence (exact)

Allowed:

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/**` (intro markup, `multi/intro/intro.js`, `multi/intro/intro.css`,
  `multi/intro/art/*.webp`, `multi/intro/fonts/*.woff2` + OFL licence texts, and the minimal `main.js`/`multi.html`
  wiring; `tutorial/runner.js` only for the documented auto-open suppression below)
- `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs` (asset routes only)
- `Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj` (embedding only)
- `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/**`
- `Docs/Handoffs/MultiRack-Simulation-20261204/intro-three-page/**`

Forbidden (zero edits):

- `origin/main` (`bdeb6a324acaf4129c10fb0846faac8b64974360`), `integration/2d-sim`, all other branches/worktrees
- `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, the handoff folder
  (`/mnt/c/Users/hp/Documents/CCF-Intro-V1-Handoff`), and all 9 frozen simulation baselines
- `Tools/MultiRackSitkaP1Lab/src/Core/**` (zero forestry/financial maths in UI/JS)
- `Tools/MultiRackSitkaP1Lab/src/Ui/PlayerApi.cs` (CSP lives there; see above)
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js`,
  `02-next-generation.js`, `dialogs/woodland.js`, and `map/view25d/**`
- `build/2d-gate/module-graph.mjs` (it does not need a layer entry; see below)
- `masters-png/`, `reference-screenshots/`, `painting-source.html` (never copy into the repo)

## Pre-settled design defaults (owner decisions; do not renegotiate)

1. **16:9 framing.** Keep the paintings' 16:9 proportions intact inside a centred 16:9 stage over the simulator's
   dark backdrop. Do not crop, stretch or letterbox inside the stage. At any viewport, compute
   `stageWidth = min(100vw, 100vh * 16 / 9)` and `stageHeight = min(100vh, 100vw * 9 / 16)`; centre it. At
   `1920×1080` and `1280×720` the stage exactly fills the viewport.
2. **Live text, buttons and arrows.** All page text, navigation controls, the page 2 loop indicator, the page 3
   arrow and the pips are real HTML/CSS/SVG. Only the painting is raster.
3. **Asset footprint.** Record the exact byte/KB footprint in `BUILDER-RESULT.md`:
   three WebP files **1,800,626 bytes (1758.4 KB)** plus the bundled fonts you add. Expected font total for the three
   latin variable files: **299,028 bytes (292.0 KB)**; combined expected **2,099,654 bytes (2050.4 KB)**. Report the
   actual `stat`/`sha256sum` values.
4. **Zero forestry math.** The intro only hides/shows itself. It must not read or write simulation state, call
   `api/multi/*`, or change any existing Scenario 1 / Scenario 2 workflow. Advancing/dismissing it must leave the
   simulator exactly as it would have loaded without it.

## Assets to copy (verify hashes)

Runtime paintings — copy **only these three** into `src/Ui/multi/intro/art/` (keep the filenames):

| Destination file | Source | Bytes | SHA-256 |
|---|---|---:|---|
| `ccf-intro-page-1-2560x1440.webp` | `runtime-webp/ccf-intro-page-1-2560x1440.webp` | 601140 | `9a369c2fc563233371c9d20124a457447d8034c90377bc9570a6f1e231d4cbac` |
| `ccf-intro-page-2-2560x1440.webp` | `runtime-webp/ccf-intro-page-2-2560x1440.webp` | 639354 | `c3e430e7f16aa523024bfe98da09377b49bf8faef46c6a82db188f9dcbfe30d3` |
| `ccf-intro-page-3-2560x1440.webp` | `runtime-webp/ccf-intro-page-3-2560x1440.webp` | 560132 | `522cd28761a137e91a388b8e8b0a12cf1c296b13f5188be0ddff738ab9d409eb` |

Bundled fonts — copy into `src/Ui/multi/intro/fonts/`. The coordinator staged them at `/tmp/intro-fonts/`; if that
directory is absent, download from the pinned URLs and verify these hashes:

| Destination file | Pinned source | Bytes | SHA-256 |
|---|---|---:|---|
| `newsreader-latin-roman.woff2` | `https://fonts.gstatic.com/s/newsreader/v26/cY9AfjOCX1hbuyalUrK4397yjA.woff2` | 132000 | `6e4f2958c3a7c4a80acde4e5a679abe7e01bc1e30b92be3c7a8b696ef401d101` |
| `newsreader-latin-italic.woff2` | `https://fonts.gstatic.com/s/newsreader/v26/cY9CfjOCX1hbuyalUrK439vCjohC.woff2` | 146872 | `5dfcd10d24af8c82927ba57f7983dd997f7b200594c09c35a1b1ed9fc4597506` |
| `figtree-latin.woff2` | `https://fonts.gstatic.com/s/figtree/v9/_Xms-HUzqDCFdgfMm4S9DQ.woff2` | 20156 | `4ba7d3d096695818fe0686be4f1e82c6b05134e18a22260336130335027462dd` |

Also copy the licence texts (source: `google/fonts` `ofl/newsreader/OFL.txt` and `ofl/figtree/OFL.txt`, staged at
`/tmp/intro-fonts/OFL-Newsreader.txt` and `OFL-Figtree.txt`) as
`src/Ui/multi/intro/fonts/OFL-Newsreader.txt` and `OFL-Figtree.txt`. They are not served; they live with the fonts.

The WebP files are the only images for the intro. Never commit `masters-png/` or `reference-screenshots/`.

## Layout and wording (copy, do not re-author)

`layout-reference.html` is the layout specification. Copy the `.pv` rules **verbatim** from its `<style>` block
(lines 54–99) and the three screen fragments from `screens()` (lines 114–153), changing only:

- the `art(pg)` element becomes
  `<img class="art" data-intro-art="N" alt="" width="2560" height="1440" decoding="async">` with no `src` until JS
  supplies the data URL;
- each `foot(pg, text)` call becomes the static footer markup below;
- the page wrapper (`<div class="scr">`) gains `data-intro-page="N"` and, for pages 2 and 3, the `hidden` attribute.

Keep every `cqw` value exactly as written (`top: 46.5cqw` for `.stages`, `40.3cqw` for `.steps`, `32.6cqw` for
`.plan3`). Keep `.scr` at `font-variation-settings: "opsz" 17` and `.title` at `"opsz" 38`. Keep the reference's
`<h3 class="title">` and `<h3 class="title sm">` inside the dialog. Keep the page 2 loop SVG exactly:

```html
<svg class="over" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
  <path d="M1365,300 C1365,276 1300,268 1220,268 L340,268 C260,268 194,276 194,296"
        fill="none" stroke="var(--ink)" stroke-width="2.2" stroke-dasharray="3 8"
        stroke-linecap="round" opacity=".85"/>
  <polygon points="185,294 203,294 194,312" fill="var(--ink)" opacity=".85"/>
</svg>
```

Footer markup (replace the `foot()` helper; keep the exact text from the reference):

```html
<!-- page 1 -->
<div class="foot">
  <p>CCF is a long-term process of repeated decisions, observation and adaptation.</p>
  <span class="pips" aria-hidden="true"><i class="on"></i><i></i><i></i></span>
  <button class="btn" type="button" data-intro-next>Next</button>
</div>
<!-- page 2: pips second on; Back + Next -->
<button class="btn ghost" type="button" data-intro-back>Back</button>
<button class="btn" type="button" data-intro-next>Next</button>
<!-- page 3: pips third on; Begin only -->
<button class="btn" type="button" data-intro-begin>Begin</button>
```

Exact player-facing strings (from `layout-reference.html`; do not reword):

- Page 1 eyebrow `INTRODUCTION`; title `What is Continuous-Cover Forestry?`; body
  `Continuous-cover forestry keeps a forest continuously wooded while it is managed. Instead of clear-felling the whole stand, trees are removed selectively and new generations establish beneath and between those that remain.`;
  state `The forest is renewed gradually over time, creating a mixed-aged, more resilient and productive woodland.`;
  principles `Keep forest cover`, `Manage repeatedly over time`, `Encourage regeneration`, `Build varied structure`;
  stages `BEFORE` / `Even-aged Sitka plantation`, `SELECTIVE TRANSFORMATION` / `Mature trees retained; openings allow regeneration`,
  `DEVELOPED CCF STRUCTURE` / `Productive trees, broadleaf diversity and new generations`; footer as above.
- Page 2 eyebrow `INTRODUCTION`; title `How CCF works over time`; body
  `CCF is a cycle of decisions, observation and adaptation. Retain continuous forest cover as you create space for new generations and review how the stand develops.`;
  the five steps and footer exactly as in `screens()`.
- Page 3 eyebrow `SCENARIO ONE`; title `Scenario One — Transforming a Sitka Plantation`; body
  `You begin with an even-aged Sitka plantation. Your task is to retain the best Sitka, create the conditions for change, and work out how to establish both Oak and Beech so that the future forest contains all three.`;
  `REPEATED SELECTIVE MANAGEMENT` / `Over many years`; the `INITIAL STATE` / `LONG-TERM GOAL` labels, lists,
  `Key idea` paragraph and footer exactly as in `screens()`.

The host wrapper (new, in `multi.html` and `intro.css`) is:

```html
<dialog id="intro-screen" class="pv intro-dialog" aria-label="Introduction">
  <div class="intro-shell">
    <div class="intro-stage">
      <!-- three .scr[data-intro-page] blocks, exactly one not hidden -->
    </div>
  </div>
</dialog>
```

CSS requirements for the wrapper:

```css
.intro-dialog { position: fixed; inset: 0; width: 100vw; height: 100vh; max-width: none; max-height: none;
  margin: 0; padding: 0; border: 0; border-radius: 0; overflow: hidden; background: transparent; color: var(--ink); }
.intro-dialog::backdrop { background: #0b1412; }
.intro-shell { width: 100%; height: 100%; display: grid; place-items: center; }
.intro-stage { position: relative; width: min(100vw, calc(100vh * 16 / 9));
  height: min(100vh, calc(100vw * 9 / 16)); aspect-ratio: 16 / 9; container-type: inline-size; overflow: hidden; }
.pv .art { object-fit: cover; }
```

Keep the reference's `.pv` custom properties (`--ink`, `--ink2`, `--eye`, `--lt`, `--lt2`, `--acc`, `--onacc`,
`--ghost`, `--base`) and the existing `--fig`/`--news` font stacks mapped to `'Figtree'` and `'Newsreader'`.

## Required behaviour

1. **Startup.** `initIntro()` runs from `main.js` before `initTutorial()`. It sets
   `dialog.dataset.introActive = 'true'` synchronously, then `showModal()` with page 1 visible and pages 2–3
   `hidden`. The simulator keeps loading normally behind the modal.
2. **Assets.** Fetch all three WebP files once, convert to `data:image/webp` URLs and assign to their `<img>`s. Fetch
   all three WOFF2 files once and register them with `FontFace` (`Newsreader` normal `200 800`, `Newsreader` italic
   `200 800`, `Figtree` normal `300 900`). Failures must not throw into the console: set
   `data-intro-error="art|fonts"` on the dialog and leave the stage base colour; the rest of the intro still works.
3. **Navigation.** `Next` advances 1→2→3; `Back` goes back; `Begin` closes the dialog. Only one page is visible at a
   time; the pips match the page. Focus the page's primary action after each change (`Next` on pages 1–2, `Begin` on
   page 3), and on close focus `#map-heading` (it already has `tabindex="-1"`). `Escape` on page 1 does not close the
   dialog; on pages 2–3 it goes Back (consistent with the production intro).
4. **Dismissal.** `Begin` sets `dataset.introActive = 'false'`, removes `open` (or calls `close()`), and does nothing
   else. No API call, no state write, no reload. The simulator is immediately interactive.
5. **Tutorial auto-open.** The older tutorial dialog must not stack on top of the new intro. In
   `tutorial/runner.js`, at the top of `maybeOpenOpening()`, if
   `document.getElementById('intro-screen')?.dataset.introActive === 'true'`, set `ui.openingShown = true` and return.
   Add a one-sentence comment explaining that the painting intro is the startup presentation. Do not change lessons,
   copy, `openIntro()`, the Learn tab, or `INTRO_PAGES`; the Learn tab must still reopen the tutorial introduction by
   explicit click.
6. **No inline code.** No `<style>`, no `style=""`, no inline `<script>`, no `onclick=` attributes. All CSS goes in
   `multi/intro/intro.css`; all behaviour in `multi/intro/intro.js`; the only `multi.html` script tag remains
   `multi/main.js`.
7. **One module.** `multi/intro/intro.js` must be a static ES module imported by `main.js` with a named import
   (`import { initIntro } from './intro/intro.js';` then `initIntro();`). Do not use a side-effect-only import: the
   module-graph checker only records named imports. Do not use dynamic `import()` or re-exports.

## Server wiring (minimal)

- Add explicit routes for `multi/intro/intro.js` (`text/javascript; charset=utf-8`),
  `multi/intro/intro.css` (`text/css; charset=utf-8`), the three WebP (`image/webp`) and the three WOFF2
  (`font/woff2`). Use a local `(route, bytes, contentType)` array and the existing `WriteAssetAsync`; do not change
  `WriteAssetAsync` or `PlayerApi.cs`. Unknown routes must keep returning the existing 404.
- Embed each new file in `SitkaP1.Ui.csproj` with the existing one-line
  `<EmbeddedResource Include="multi/…" LogicalName="SitkaP1.Ui.multi.…" />` pattern. The JS LogicalName must be
  exactly `SitkaP1.Ui.multi.intro.intro.js` and its route exactly `multi/intro/intro.js`, or the module graph fails.
- Add to `multi.html` only: `<link rel="icon" href="data:,">` (prevents a favicon 404), the intro stylesheet link,
  and the intro dialog markup. Do not add a second `<script>`.

## Required tests (`tests/intro-three-page/`)

**T1 — `check-intro-contract.mjs`** (plain Node, no packages):
- reads `multi.html`, `multi/intro/intro.css`, `multi/intro/intro.js`, `MultiRoutes.cs`, `SitkaP1.Ui.csproj`;
- asserts exactly one `<script` in `multi.html`, zero `<style`, zero `style=`, zero `onclick=`, zero
  `http://`/`https://` URLs in intro markup, zero `@import`, zero `@font-face` URL rules, zero `fetch('api/` or
  `/api/` in `intro.js`;
- asserts all three `data-intro-page` sections, the exact page titles/footers, the page 2 loop path and the page 3
  `.ln`/`plan3`/`mid3` markers exist;
- asserts the six asset files exist with the exact byte counts above, and the routes/LogicalNames are present.
- Prints one line per assertion and `INTRO-CONTRACT-SUMMARY checks=<n> failed=<n>`; exits non-zero on failure.

**T2 — `run-intro-three-page.mjs`** (plain Node + the built UI DLL + the Playwright Chromium already on this box):
- requires `src/Ui/bin/Release/net8.0/sitkap1-ui.dll` (build first; do not build inside the test);
- starts that DLL on an OS-assigned loopback port from a scratch working directory outside the repo, containing
  `fixtures/derived/p1d-30m-sitka-adult-v1.sitkap1fx.json`, with `XDG_DATA_HOME` in the scratch dir and
  `--multi-experiment=ma-1`; reads the capability URL from stdout; kills the server and removes the scratch dir in a
  `finally`;
- fetches `GET /s/<cap>/multi/intro/art/ccf-intro-page-{1,2,3}-2560x1440.webp`: `200`, `content-type: image/webp`,
  exact byte length; the three font routes: `200`, `font/woff2`; an unknown
  `multi/intro/art/nope.webp` and `multi/intro/fonts/nope.woff2`: `404`;
- launches `/home/jer/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome` (override with `CHROME`) headless
  with CDP (Node's global `WebSocket`; no npm packages), navigates to `/s/<cap>/multi`;
- at **1920×1080** and **1280×720**, reloading to page 1 each time, asserts:
  - the dialog is open and page 1 is the only visible page; painting 1 is `complete`, `naturalWidth === 2560`,
    `naturalHeight === 1440`, `src` starts `data:image/webp`;
  - Next → page 2: painting 2, five numbered steps, the loop `<path>`/`<polygon>` present; Back returns to page 1;
  - Next twice → page 3: painting 3, `.plan3`, `.ln` with non-zero height, `Begin`;
  - `document.fonts.check('500 40px Newsreader')`, `document.fonts.check('500 16px Figtree')` and the italic
    Newsreader check are true; computed `font-family` on `.title` contains `Newsreader` and on `.body` contains
    `Figtree`; computed `font-variation-settings` on `.title` contains `opsz` 38 and on `.scr` contains `opsz` 17;
  - the stage is centred, within the viewport, and `Math.abs(width / height - 16 / 9) < 0.01`; the painting's rect
    equals the stage rect within 1 px; every `.foot` is inside the stage; `document.documentElement.scrollWidth <=
    innerWidth + 1` and each visible `.scr` has no horizontal overflow;
  - Begin: `#intro-screen.open === false`, `document.querySelector('dialog[open]') === null`, `#workspace` is not
    hidden and no longer has `data-blank-start`, and focus is on `#map-heading` (or within `#workspace`);
  - zero `console` errors, zero `Runtime.exceptionThrown`, zero CSP-violation log entries, zero 404 responses, and
    zero requests whose origin is not the test server (ignore `data:` URLs).
- Saves one screenshot per page per viewport to `${EVIDENCE_DIR:-/tmp/intro-three-page-evidence}` and prints
  `INTRO-THREE-PAGE PASS viewports=2 pages=3`; exits non-zero on any failure.

Do not replace these with DOM-stand-in tests: the acceptance evidence is a real headless browser against the real
served process.

## Verification commands (run all; report exact output)

```bash
export DOTNET_ROOT=/home/jer/.dotnet
export PATH=/home/jer/.dotnet:/home/jer/.local/share/vite-plus/bin:$PATH
cd /home/jer/Development/CCF-worktrees/intro-3page/Tools/MultiRackSitkaP1Lab

# 1. Pinned .NET 8 Release build: must be 0 warnings / 0 errors
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers

# 2. Module graph: must PASS, acyclic, all modules reachable
node build/2d-gate/module-graph.mjs

# 3. Static intro contract
node tests/intro-three-page/check-intro-contract.mjs

# 4. Real server + headless browser/asset check at 1920x1080 and 1280x720
node tests/intro-three-page/run-intro-three-page.mjs /tmp/intro-three-page-evidence

# 5. Fence and handoff integrity
git -C /home/jer/Development/CCF-worktrees/intro-3page diff --name-status c0fc3484b9adcf0b05f19916143ecce24a6b4b9e...HEAD
sha256sum /mnt/c/Users/hp/Documents/CCF-Intro-V1-Handoff/runtime-webp/*.webp
```

Environment note: `.p0ref/` is already seeded in this worktree with `SitkaLab.Core.dll` SHA-256
`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, which is the hash `SitkaP1.Core.csproj`
enforces. **Do not run `build/build-p0-core-ref.sh`** and do not replace `.p0ref`.

**Do not** run the Core/Corridors/Save suites, the 2.5D suites, `compact-frame`, `selftest.sh`, the full
`build/2d-gate.sh`, or Unity. Report them `NOT TESTED — excluded by packet`.

## Commits and documents

- One implementation commit (assets + UI + server wiring + tests), then one docs commit, both on
  `feat/multi-2d-intro-three-page-v1`.
- Every commit needs the trailer line `Executed-By: claudeAgent/claude-sonnet-5-5/high` (or the true executed model
  and effort if dispatched on a fallback).
- Write `Docs/Handoffs/MultiRack-Simulation-20261204/intro-three-page/BUILDER-RESULT.md`: HEAD, base, files changed,
  exact commands, PASS/FAIL/NOT TESTED per gate, the observed asset sizes/hashes and browser results, the exact byte
  footprint, what was deliberately not done (no `PlayerApi.cs`, no Core, no painting-source port), known
  limitations, and remaining gates for independent review.
- Leave `TASK-PACKET.md` and `routing-ledger.jsonl` untouched; the coordinator owns the ledger.
- Do not create `INDEPENDENT-REVIEW.md`; the reviewer writes it on the review branch.

## Acceptance criteria

| # | Criterion | Evidence |
|---|---|---|
| A1 | Three pages render the three runtime WebP paintings | T2 painting 1/2/3 `naturalWidth` and `data:image/webp` |
| A2 | Exact live wording, buttons, pips, page 2 loop and page 3 arrow | T1 string/markup assertions + T2 DOM/computed assertions |
| A3 | 16:9 stage, no crop, no horizontal overflow at 1920×1080 and 1280×720 | T2 geometry assertions at both viewports |
| A4 | Bundled Newsreader (400/500 normal/italic, opsz 38/17) and Figtree (400/500/600/700) load locally | T2 `document.fonts.check` + computed family/opsz; T1 font files/hashes |
| A5 | WebP routes `200 image/webp`, unknown routes `404`; zero console/CSP/404/external requests | T2 route + network assertions |
| A6 | Clean transition into the simulator; no API/state change from the intro | T2 Begin assertions + code inspection |
| A7 | Release build 0/0 and module graph PASS, acyclic | commands 1 and 2 |
| A8 | File fence respected; handoff folder and frozen baselines untouched | command 5 + `git diff --name-status` |

## Stop and report if

- you believe you must edit `PlayerApi.cs`, `src/Core/**`, `map/view25d/**`, `dialogs/woodland.js`, the frozen
  lesson files, `build/2d-gate/module-graph.mjs`, or any out-of-fence file;
- the CSP blocks a technique even after the verified data-URL/FontFace route;
- `.p0ref` is missing or its hash is not the pinned value;
- a gate fails after one bounded repair attempt;
- you would have to invent wording, a layout value or an asset to make a test pass.

Report the failure with the exact command and output rather than widening scope.
