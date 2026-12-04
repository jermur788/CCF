# BUILDER RESULT — 2D Simulator: Three-Page Opening Introduction

| Field | Value |
|---|---|
| Builder | Claude Sonnet 5.5, effort `high` (`claudeAgent/claude-sonnet-5-5/high`) |
| Worktree | `/home/jer/Development/CCF-worktrees/intro-3page` |
| Branch | `feat/multi-2d-intro-three-page-v1` |
| Base (`origin/integration/2d-sim`) | `c0fc3484b9adcf0b05f19916143ecce24a6b4b9e` |
| Starting HEAD (packet commit) | `27fbf1508813a6e00a732914c645df1deb2cf75d` |
| Implementation commit | `21dd745e2def732159d265283d871486fff3fd71` |
| Docs commit | this file's own commit (the commit that adds `BUILDER-RESULT.md`; its SHA is reported in the builder's hand-back message, not self-referenced here) |
| Task packet | `TASK-PACKET.md` (untouched) |
| Status | Implementation complete; all four required gates PASS. Not independently reviewed. Not integrated. |

## What was built

The standalone 2D simulator (`/multi`) now opens with Fable's approved three-page introduction:

- A modal `<dialog id="intro-screen" class="pv intro-dialog">` containing a centred 16:9 stage (`min(100vw, 100vh*16/9)` by `min(100vh, 100vw*9/16)`, a `container-type: inline-size` box) over a `#0b1412` backdrop. At 1920×1080 and 1280×720 the stage exactly fills the viewport.
- Three runtime WebP paintings (raster only). Everything else is live HTML/CSS/SVG: eyebrow, title, body, principles, stage and step lists, the page 2 dotted loop arrow (inline SVG, `viewBox 0 0 1600 900`), the page 3 `.ln` arrow, pips, Back/Next/Begin.
- The `.pv` rules, every `cqw` position (`.stages` 46.5, `.steps` 40.3, `.plan3` 32.6), `opsz` 17 on `.scr` and 38 on `.title`, and all wording are copied from `layout-reference.html` (no `painting-source.html` code was ported).
- Bundled Newsreader (variable roman + italic) and Figtree (variable) latin WOFF2, registered at run time.
- `Escape`: nothing on page 1; Back on pages 2–3. `Begin` closes the dialog and focuses `#map-heading`.
- `tutorial/runner.js` `maybeOpenOpening()` returns early (setting `ui.openingShown = true`) while `#intro-screen` has `data-intro-active="true"`, so the older tutorial opening dialog never stacks on the intro. The Learn tab, `openIntro()`, `INTRO_PAGES` and the lessons are unchanged.

### Working inside the unchanged document policy (`PlayerApi.cs` was NOT edited)

Policy: `default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; connect-src 'self'; …`

| Need | Technique |
|---|---|
| Images (`img-src data:`) | `fetch()` each WebP route, `FileReader.readAsDataURL`, set `img.src` to the `data:image/webp;base64,…` URL. The `<img>` elements carry no `src` in the markup. |
| Fonts (no `font-src`) | `fetch()` each WOFF2 as an `ArrayBuffer`, `new FontFace(family, buffer, descriptors)`, `await face.load()`, `document.fonts.add(face)`. No `@font-face` rule exists anywhere. |
| Styles (`style-src 'self'`) | One external stylesheet `multi/intro/intro.css`; no `<style>`, no `style=""`. |
| Scripts (`script-src 'self'`) | `multi.html` still has exactly one `<script type="module" src="multi/main.js">`; `main.js` has the named import `import { initIntro } from './intro/intro.js';` and calls `initIntro();` immediately before `initTutorial();`. |
| Favicon | `<link rel="icon" href="data:,">` (no favicon 404). |

### The intro never touches the simulation

`intro.js` makes no `api/multi/*` call and reads/writes no simulation state. Its only `fetch()` calls are the six same-origin asset routes. The browser test confirms zero network requests of any kind after `Begin`, and that `#workspace[data-blank-start]` is exactly as it was before `Begin`.

## Files changed (`git diff --name-status c0fc3484b9adcf0b05f19916143ecce24a6b4b9e...HEAD`, implementation commit)

```
A	Docs/Handoffs/MultiRack-Simulation-20261204/intro-three-page/TASK-PACKET.md   (coordinator's earlier packet commit 27fbf150, not mine)
M	Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs
M	Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj
A	Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/ccf-intro-page-1-2560x1440.webp
A	Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/ccf-intro-page-2-2560x1440.webp
A	Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/ccf-intro-page-3-2560x1440.webp
A	Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/fonts/OFL-Figtree.txt
A	Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/fonts/OFL-Newsreader.txt
A	Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/fonts/figtree-latin.woff2
A	Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/fonts/newsreader-latin-italic.woff2
A	Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/fonts/newsreader-latin-roman.woff2
A	Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.css
A	Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.js
M	Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
M	Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html
M	Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js
A	Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs
A	Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-three-page.mjs
```

Plus this docs commit: `Docs/Handoffs/MultiRack-Simulation-20261204/intro-three-page/BUILDER-RESULT.md`.

All paths are inside the packet's write fence. Not touched: `PlayerApi.cs`, `src/Core/**`, `map/view25d/**`, `dialogs/woodland.js`, tutorial lessons, `build/2d-gate/module-graph.mjs`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, the handoff source folder, `routing-ledger.jsonl`, `origin/main`, `integration/2d-sim`. No review branch or `INDEPENDENT-REVIEW.md` was created.

## Server wiring

- `MultiRoutes.cs`: one new local array `MultiIntroAssets` of `(Route, Asset, ContentType)` (8 entries: `intro.js` `text/javascript; charset=utf-8`, `intro.css` `text/css; charset=utf-8`, three `image/webp`, three `font/woff2`) registered through the existing `WriteAssetAsync`. `WriteAssetAsync` is unchanged; unknown routes under `multi/intro/` still return the existing 404.
- `SitkaP1.Ui.csproj`: eight one-line `EmbeddedResource` entries (`SitkaP1.Ui.multi.intro.intro.js`, `…intro.css`, `…intro.art.*.webp`, `…intro.fonts.*.woff2`). The OFL texts live beside the fonts and are neither embedded nor served.

## Asset footprint (actual `stat` / `sha256sum`)

| File | Bytes | SHA-256 (matches the pin) |
|---|---:|---|
| `art/ccf-intro-page-1-2560x1440.webp` | 601140 | `9a369c2fc563233371c9d20124a457447d8034c90377bc9570a6f1e231d4cbac` |
| `art/ccf-intro-page-2-2560x1440.webp` | 639354 | `c3e430e7f16aa523024bfe98da09377b49bf8faef46c6a82db188f9dcbfe30d3` |
| `art/ccf-intro-page-3-2560x1440.webp` | 560132 | `522cd28761a137e91a388b8e8b0a12cf1c296b13f5188be0ddff738ab9d409eb` |
| `fonts/newsreader-latin-roman.woff2` | 132000 | `6e4f2958c3a7c4a80acde4e5a679abe7e01bc1e30b92be3c7a8b696ef401d101` |
| `fonts/newsreader-latin-italic.woff2` | 146872 | `5dfcd10d24af8c82927ba57f7983dd997f7b200594c09c35a1b1ed9fc4597506` |
| `fonts/figtree-latin.woff2` | 20156 | `4ba7d3d096695818fe0686be4f1e82c6b05134e18a22260336130335027462dd` |
| `fonts/OFL-Newsreader.txt` | 4394 | (licence text, not served) |
| `fonts/OFL-Figtree.txt` | 4388 | (licence text, not served) |

- Three WebP: **1,800,626 bytes (1758.4 KB)**.
- Three WOFF2: **299,028 bytes (292.0 KB)**.
- Combined runtime assets: **2,099,654 bytes (2050.4 KB)**, exactly the expected figure.
- Plus two OFL texts, 8,782 bytes (8.6 KB), not served.
- The three source WebP hashes in the handoff folder (`sha256sum …/runtime-webp/*.webp`) match the repository copies. `masters-png/`, `reference-screenshots/` and `painting-source.html` were never copied.

## Environment

Ubuntu WSL; .NET SDK 8.0.134; Node v26.14.0 (global `WebSocket`, no npm packages); Google Chrome for Testing 159.0.8154.6 (`ms-playwright/chromium-1255`), headless, driven over CDP. `.p0ref` was already seeded; `build-p0-core-ref.sh` was not run.

## Gates

| # | Gate | Command (from `Tools/MultiRackSitkaP1Lab`) | Result |
|---|---|---|---|
| 1 | Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | **PASS** — `Build succeeded. 0 Warning(s) 0 Error(s)` (first build 16.9 s; the final re-run was incremental, 1.6 s, same 0/0) |
| 2 | Module graph | `node build/2d-gate/module-graph.mjs` | **PASS** — `MODULE-GRAPH PASS: 32 modules, acyclic, all reachable from main.js, 1 module script tag` (`intro/intro.js` is in the topological order before `tutorial/runner.js` and `main.js`) |
| 3 | Static contract | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS** — `INTRO-CONTRACT-SUMMARY checks=110 failed=0` |
| 4 | Real server + headless browser | `node tests/intro-three-page/run-intro-three-page.mjs /tmp/intro-three-page-evidence` | **PASS** — 137 PASS lines, 0 FAIL, final line `INTRO-THREE-PAGE PASS viewports=2 pages=3 checks=137`, exit 0 |
| 5 | Fence / handoff integrity | `git diff --name-status c0fc3484…HEAD`; `sha256sum …/runtime-webp/*.webp` | **PASS** — only fenced paths changed (list above); handoff hashes equal the pins |
| — | Core / Corridors / Save suites, 2.5D suites, `compact-frame`, `selftest.sh`, full `build/2d-gate.sh`, Unity | — | **NOT TESTED — excluded by packet** |
| — | Other `/multi` browser drivers (e.g. `tutorial-part1-ui`, `floating-tutorial-ux`, `ui-redesign`, `tests/shared/tutorial-opening.mjs` users) | — | **NOT TESTED — excluded by packet** (see limitation 1) |

### What gate 4 covers (from the run log)

- Routes: the three WebP `200 image/webp` with exact byte counts; the three WOFF2 `200 font/woff2` with exact byte counts; `intro.js` `200 text/javascript`; `intro.css` `200 text/css`; `multi/intro/art/nope.webp` and `multi/intro/fonts/nope.woff2` both `404`.
- At **1920×1080** and **1280×720**, reloading to page 1 each time, for pages 1, 2 and 3: only that page visible; painting `complete`, `naturalWidth 2560`, `naturalHeight 1440`, `src` starts `data:image/webp`; pips match; the stage is 16:9 (`|w/h − 16/9| < 0.01`), inside the viewport, centred and exactly fills it; the painting rect equals the stage rect within 1 px; every `.foot` is inside the stage; `documentElement.scrollWidth <= innerWidth + 1`; the visible `.scr` has no horizontal overflow.
- Page 2: five numbered steps, loop `<path>` and `<polygon>` present, Back returns to page 1. Page 3: `.plan3`, `.ln` with non-zero height, Begin.
- Fonts: `document.fonts.check` true for `500 40px Newsreader`, `italic 500 40px Newsreader`, `500 16px Figtree`, `700 16px Figtree`; the three bundled faces are in `loaded` state (`Newsreader/normal`, `Newsreader/italic`, `Figtree/normal`); computed `font-family` on `.title` contains `Newsreader`, on `.body` contains `Figtree`; computed `font-variation-settings` is `"opsz" 38` on `.title` and `"opsz" 17` on `.scr`.
- Behaviour: Next/Back/Begin driven with real mouse events; the primary button has focus after each page change; `Escape` on page 1 leaves the dialog open on page 1; `Escape` on page 3 goes Back to page 2; exactly one modal dialog is open on load and the tutorial opening dialog is not open.
- `Begin`: `#intro-screen.open === false`, `dataset.introActive === 'false'`, `document.querySelector('dialog[open]') === null`, `#workspace` visible, focus on `#map-heading`, **zero network requests after the click**, `#workspace[data-blank-start]` unchanged from before the click.
- Whole run: zero `console` errors, zero `Runtime.exceptionThrown`, zero CSP-violation log entries and zero `securitypolicyviolation` events in the page, zero 404 responses, zero requests whose origin is not the test server (`data:` ignored); server stopped cleanly on SIGINT; scratch directory removed.

## Rendered evidence

`/tmp/intro-three-page-evidence/` (outside the repository; not committed):

- `intro-1920x1080-page-1.png`, `intro-1920x1080-page-2.png`, `intro-1920x1080-page-3.png`, `intro-1920x1080-after-begin.png`
- `intro-1280x720-page-1.png`, `intro-1280x720-page-2.png`, `intro-1280x720-page-3.png`, `intro-1280x720-after-begin.png`

I viewed `intro-1920x1080-page-1.png` and `intro-1280x720-page-2.png`. They match the handoff reference layout (title, principles, stage labels, five steps with the dotted loop, pips and buttons on the water). Pixel-level comparison against `reference-screenshots/` was not performed (those images are not in the repository and the packet does not ask for a diff).

## Deliberately not done

- No edit to `PlayerApi.cs` (CSP unchanged), `src/Core/**` (zero forestry/financial maths in UI/JS), or any other out-of-fence file.
- No port of `painting-source.html` drawing code; no PNG masters or reference screenshots in the repository.
- No Google Fonts links, external images, `@import`, `@font-face` URL rules, inline `<style>`/`style=""`/inline script.
- No persistence: the intro is shown on every page load, as the packet specifies.
- No `INDEPENDENT-REVIEW.md`, no review branch, no push, no merge.

## Decisions and deviations the reviewer should look at

1. **Page 3 buttons: Back + Begin.** The packet's footer snippet comments page 3 as "Begin only", but it also says to take the footer "exactly as in `screens()`", and `layout-reference.html` `foot()` (`pg>1` adds Back) and `reference-screenshots/ccf-intro-page-3-reference-1920x1080.png` both show Back and Begin. I kept Back and treated "Begin only" as "Begin replaces Next". Packet behaviour 3 (`Back` goes back; `Escape` on pages 2–3 goes Back) is consistent with this. If Begin-only was intended, delete one `<button … data-intro-back>` line in `multi.html` and update the two contract/browser assertions.
2. **`data-blank-start` assertion changed.** The packet's T2 asks that after Begin `#workspace` "no longer has `data-blank-start`". In a fresh `--multi-experiment=ma-1` session the simulator itself keeps `data-blank-start="true"` until the player chooses New / Load / a tutorial woodland (`main.js` `setBlankStart`; Begin is outside that logic and must leave the simulator "exactly as it would have loaded without it"). Observed: `true` before and after Begin at both viewports. The test therefore asserts the attribute is unchanged by closing the intro, not that it is removed. I did not touch `main.js` blank-start logic to satisfy the literal wording.
3. **`data-intro-error` format.** Set to `art`, `fonts`, or `art fonts` (space-separated) when both fail. This is the packet's `art|fonts` read as "either, or both". Not exercised by a failing-asset test; the failure path is code-reviewed only.
4. **Extra assertions** beyond the packet list: pinned SHA-256 of the six assets in T1; loaded-face membership (because `document.fonts.check` returns true for an unregistered family); Escape behaviour; focus after each page; tutorial dialog not stacked; no network requests after Begin; server SIGINT exit.

## Known limitations / residual risks

1. **Other `/multi` browser drivers were not run and will likely need attention.** The intro is a modal that opens on every fresh page load. Existing drivers that click straight into the map, or that expect `#tutorial-opening` to open on a fresh profile (`tests/tutorial-part1-ui`, and any driver seeding `opening: 'none'` via `tests/shared/tutorial-opening.mjs`), will now meet the intro first and, for the tutorial-opening test, no longer see the auto-opened dialog. This is the behaviour the packet requires (behaviour 5), and those suites are excluded by the packet, so no result is claimed. The integration gate should decide whether those drivers dismiss the intro (click Begin) or whether a test-only bypass is wanted.
2. **Failure paths untested.** Missing/failed asset routes (`data-intro-error`) are not exercised by a negative test; only the success path and the 404 routes are.
3. **Single engine.** Verified only in Chrome for Testing 159 (headless, Linux). The `FontFace`/`ArrayBuffer` technique and `container-type`/`cqw` units are not checked in Edge or Firefox.
4. **Only two viewports.** 1920×1080 and 1280×720 (both exactly 16:9). Other aspect ratios rely on the `min()` stage formula and were not browser-tested; the stage is not letterboxed inside, by design.
5. **No pixel comparison** against the reference screenshots (see above).
6. **First paint ordering.** The modal opens before the paintings and fonts arrive; for a moment the stage shows its base colour (`#C9DADC`) with live text in fallback fonts, then updates. This is inherent to the data-URL/`FontFace` route required by the CSP.
7. **Not independently reviewed or integrated.** No claim of integration, Unity, or whole-gate (`build/2d-gate.sh`) verification is made.

## Remaining gates for independent review

- Fresh read-only review of the diff against the packet fence and the CSP constraint (`PlayerApi.cs` unchanged; no inline code; single script tag).
- Re-run gates 1–4 on the review branch from a clean checkout of `feat/multi-2d-intro-three-page-v1`.
- Decide on limitation 1 (other `/multi` drivers) and deviations 1–2 before integration into `integration/2d-sim`.
- Optional: owner visual sign-off of the eight evidence screenshots against the reference screens.
