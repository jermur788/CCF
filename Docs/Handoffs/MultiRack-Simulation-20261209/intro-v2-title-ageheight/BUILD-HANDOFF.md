# Build handoff: Opening Title Screen and updated three-page intro art

Status: **built, pushed, not merged.** Ready for an independent review and then single-integrator combine.

| | |
|---|---|
| Feature branch | `feat/multi-2d-intro-v2-title-ageheight-v1` |
| Base | `origin/integration/2d-sim` at `503556ee737b166789fbb439a58581877d40197c` |
| `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360`, not touched |
| `.p0ref` | `SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, copied from an existing worktree; `build-p0-core-ref.sh` was not run |
| Builder | Claude Opus 5.5. The coordinator role (worktree setup, gate runs) was done by the builder in the same session; no separate coordinator agent was started. |

## What changed for the player

The opening introduction is now four screens instead of three:

0. **Opening title (new).** An autumn painting at eye level on a forest road in a mixed conifer-broadleaf forest after
   transformation from a Sitka plantation (owner-chosen, replacing the earlier Option C overlook; see "Page 0 revision"
   below). It carries the live title **The Continuous Cover Forester** as a big stacked title-card lockup down the left
   side ("THE" and "FORESTER" in tracked Figtree capitals around "Continuous / Cover" in large two-line Newsreader, cream
   and gold over a soft shade), and one muted-gold **Continue** button at the lower right. It has no pips, subtitle or tagline.
1. **What is CCF?** 2. **How CCF works over time.** 3. **Scenario One.** Same live text, buttons and pips as before. Only
   the paintings changed: trees now grow visibly older, taller and fuller from left to right (the V2 age-and-height art).

Behaviour:

- **Continue** goes to page 1.
- Page 1 offers only **Next** (no Back button, as before); **Escape** on page 1 returns to the title.
- **Escape** does nothing on the title (the first page, as page 1 was before) and goes back one page on pages 1–3.
- **Begin** on page 3 still opens the Starting Menu.
- **Replay the introduction** on the Starting Menu now starts from the title.
- The delayed-start tutorial guard (`introActive` / durable `introShown`) is unchanged.
- The intro still sends no simulation request.
- The Starting Menu backdrop is still page 1's painting (`data-intro-art-copy="1"`), unchanged. The title art could
  serve as that backdrop later, but that would be a separate design choice.

There is no Skip control in the intro today, and none was added.

## Files

Product (inside the packet fence):

- `src/Ui/multi/intro/art/ccf-intro-page-0-title-2560x1440.webp`: new.
- `src/Ui/multi/intro/art/ccf-intro-page-{1,2,3}-2560x1440.webp`: replaced with the V2 art.
- `src/Ui/multi/intro/intro.js`: paintings are matched to `data-intro-art="N"` by page number (0–3), not array
  position + 1, and four routes are loaded. Comments are updated. Navigation logic is unchanged; it was already generic
  over the page count.
- `src/Ui/multi/intro/intro.css`: `.pv .foot0`, and the page 0 title lockup: `.pv .title0` with its three parts
  (`.t-kick`, `.t-main`, `.t-sub`) and a decorative shade on `.pv .title-screen::before` (on the page, so the heading box
  stays exactly the text). The lockup is the owner-chosen "option 3" (see "Page 0 revision").
- `src/Ui/multi/multi.html`: page 0 markup added and page 1 is now `hidden`. Still exactly one `<script>` tag, zero
  `<style>` and zero `style=`. The title is an `<h2>`, because the page already has its one `<h1>`, and pages 1–3 use
  `<h3>`.
- `src/Ui/MultiRoutes.cs` and `src/Ui/SitkaP1.Ui.csproj`: one explicit `200 image/webp` route and one embedded resource
  for page 0. Other `multi/intro/...` paths still return 404. The page policy (CSP) is unchanged.

Tests inside the fence:

- `tests/intro-three-page/check-intro-contract.mjs`: four screens in order 0–3, the page 0 markup, CSS and wording, the
  Continue/Next/Back/Begin counts, the art folder holding exactly the four WebPs, and four routes and resources. The
  pinned sizes and hashes are those below.
- `tests/intro-three-page/run-intro-three-page.mjs`, which now checks:
  - page 0 layout, position and font;
  - Escape on the title, and Escape from page 1 back to the title;
  - reopening from the Starting Menu;
  - keyboard-only Enter through all four screens back to the Starting Menu;
  - 8 screens checked across both viewports.
- `tests/intro-three-page/run-intro-race.mjs`: one extra Continue click before Next, Next, Begin.

Tests **outside the original fence**. The owner approved widening it during the build, for test-only changes:

- `tests/shared/intro-opening.mjs`: the shared dismiss helper chose Begin when `page >= pageCount`, which is wrong once
  pages are numbered 0–3, so it threw "intro next button not clickable on page 3". It now presses Begin when the
  visible page offers one, and Next/Continue otherwise, so it no longer depends on page numbering. Seven drivers use it,
  including `phase1-time-history-ui` and `s0c-parity`, which `2d-gate.sh --browser` Stage B runs (WSL/Windows Edge only).
- `tests/view25d-slice/test-intro-opening-helper.mjs`: the mock now models screens 0–3 and also an older 1–3 intro.
- Six drivers that click `data-intro-page="1"`, `"2"` and `"3"` by number now click Continue on page 0 first:
  - `tutorial-part1-ui/drive-tutorial-part1.mjs` (2 places)
  - `floating-tutorial-ux/drive-floating-tutorial.mjs`
  - `tutorial-playtest-polish/drive-tutorial-polish.mjs`
  - `ui-redesign/drive-ui-redesign.mjs`
  - `tutorial-flow-fix/drive-tutorial-flow.mjs` (it now expects the intro and its replay to start on page 0)
  - `screen-polish-ui/drive-screen-polish.mjs`

No change was made to `src/Core/**`, `src/Ui/multi/map/view25d/**`, `main.js`, `multi.css`, `module-graph.mjs`,
`Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `.p0ref`, or the external artwork folder.

## Shipped runtime art

Pages 1–3 were copied byte-for-byte from `/media/jer/Files/CCF/Media/CCF-Intro-V2-AgeHeight-Handoff/runtime-webp/`
(read only). Page 0 was copied byte-for-byte from the page 0 art workshop,
`/media/jer/Files/CCF/Media/CCF-Intro-Page0-C3-Workshop-20261209/renders/final_c3g/ccf-intro-page-0-title-2560x1440.webp`
(see "Page 0 revision"); the read-only handoff folder was not modified. They are 2560×1440 RGB WebP, and each is within the 300–800 KB budget. No masters, reference screenshots,
the archived draft A, or tools from that folder were committed.

| File (`src/Ui/multi/intro/art/`) | Bytes | KB | SHA-256 |
|---|---:|---:|---|
| `ccf-intro-page-0-title-2560x1440.webp` | 596974 | 583.0 | `6b282d90bb96da4b82d29b1b3eeb4354f70bec7810ce29dc33b0b48cfd43c2c9` |
| `ccf-intro-page-1-2560x1440.webp` | 527098 | 514.7 | `3f874c6921472afe86cb0112ac984664c45f294c60e72ee0f87b129f62cd6fe2` |
| `ccf-intro-page-2-2560x1440.webp` | 592166 | 578.3 | `ecce89a4118776bcefb444d61aeccac80c8d8b58bd562b02eba82122306f8224` |
| `ccf-intro-page-3-2560x1440.webp` | 526232 | 513.9 | `e7a8c5e3c4de3704b9d4d71f552798fe40a30ae9cba2111f5282662b411d15fd` |

The four images total 2,242,470 bytes, against 1,800,626 bytes for the three V1 images they replace or join, a
difference of +441,844 bytes.

Pages 1–3 are byte-identical to the art in the earlier local-only V2 commit `6a09f3b8`, which is superseded by this
branch.

## Verification (all run in this worktree, on this machine)

The packet named `$HOME/.dotnet/dotnet` and `$HOME/.local/node/bin/node`, but neither exists on this host. These were
used instead:

- `/usr/bin/dotnet`, with `global.json` selecting SDK **8.0.133**;
- `node` v26.14.0;
- Chrome for Testing 148 (`~/.cache/ms-playwright/chromium-1223`), passed as `CHROME=`;
- `/usr/bin/chromium` 156 for the tutorial-flow driver harness.

| Check | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **0 warnings, 0 errors** |
| `node build/2d-gate/module-graph.mjs` | **PASS**: 41 modules, acyclic, 1 module script tag (file unchanged) |
| `node tests/intro-three-page/check-intro-contract.mjs` | **PASS** 142/0 (after the page 0 revision and the delta-review follow-ups) |
| `DOTNET=/usr/bin/dotnet CHROME=… node tests/intro-three-page/run-intro-three-page.mjs` | **PASS** `viewports=2 pages=4 checks=188` after the page 0 revision (details below) |
| `node tests/intro-three-page/run-intro-race.mjs` | **PASS** 15/15 |
| `node tests/view25d-slice/test-intro-opening-helper.mjs` (mock) | **PASS** 9 assertions |
| Shared helper against the real built server (throwaway probe, not committed) | **dismissed**, 4 clicks over pages 0,1,2,3. Before the fix it threw on page 3. |
| `node tests/theme/theme.test.mjs` (static; asserts on intro markup) | **PASS** 27 |
| `tests/tutorial-flow-fix/drive-tutorial-flow.mjs` (all modes, both viewports) | `intro` mode **PASS** at both viewports. 4 failures (details below). |
| `tests/floating-tutorial-ux/drive-floating-tutorial.mjs 1280x720` | Gets through the intro and Starting Menu. Fails later with "Timeout waiting for step observe" (details below). |
| `git diff --check` | clean |
| `.p0ref` SHA-256 | `9a99f781…34b3`, unchanged |
| Ports `:33767`, `:43649`, `:46593` | free before and after; no `sitkap1-ui` process left |
| External artwork folder | read only; nothing written |

The browser check covered both 1920×1080 and 1280×720:

- all four WebPs serve as `200 image/webp` with exact bytes, and unknown routes return 404;
- every painting decodes at 2560×1440 as a `data:image/webp`;
- the bundled Newsreader and Figtree faces are loaded;
- the stage is 16:9, filled and centred, with no horizontal overflow;
- the title lockup is at left 5.2cqw with its bottom 12cqw above the stage bottom, inside the left 60% and below the
  top 25%, is three parts (tracked Figtree capitals around a two-line 9.6cqw Newsreader "Continuous / Cover"), and does
  not overlap Continue;
- Continue's right edge sits 5cqw from the stage edge, inside the foot bar;
- zero console errors, exceptions, CSP violations, 404s or off-origin requests.

The tutorial-flow failures are one assertion, run 4 times: "Start Guided Tutorial creates the 2-rack starter" expects
`livingCount === 288` and gets 252.

The two driver failures above both already fail on the untouched base. Each was re-run on a throwaway build of
`503556ee` with the same result: the tutorial-flow check fails identically (26 pass, 2 fail in `single` mode), and the
floating-tutorial driver fails identically (3 pass, 1 fail). Both come from the tutorial or starter content, not from
the intro.

Mutation check of the contract, on a scratch copy:

- 7 of 8 deliberate breaks are caught:
  - page 1 made visible;
  - Continue relabelled;
  - title typo;
  - page 0 CSS removed;
  - JS page index;
  - wrong art bytes;
  - deleted route.
- A *commented-out* route line still passes the text check (a limit of the existing `includes` style). The browser
  check's live `200 image/webp` fetch catches that case.

Evidence screenshots, outside Git: `/tmp/introv2/evidence/` (8 screens + after-Begin per viewport, race shots). They are
temporary; rerun the browser check to regenerate them.

**Deliberately not run** (per the packet): full `2d-gate.sh`, `Core.Tests`, `Phase1Save.Tests`, the 2.5D suites,
`selftest.sh` and Unity. Stage B (`--browser`) needs WSL with Windows Edge and cannot run on this host. The other
drivers changed above were not run end to end. Their change is the same one-click insert, and each still passes
`node --check`.

## Reproduce

```bash
cd Tools/MultiRackSitkaP1Lab
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
node build/2d-gate/module-graph.mjs
node tests/intro-three-page/check-intro-contract.mjs
DOTNET=/usr/bin/dotnet CHROME=<chromium> node tests/intro-three-page/run-intro-three-page.mjs /tmp/intro-evidence
DOTNET=/usr/bin/dotnet CHROME=<chromium> node tests/intro-three-page/run-intro-race.mjs /tmp/intro-evidence
node tests/view25d-slice/test-intro-opening-helper.mjs
```

## Known limits and notes for review

- The art is a painterly Blender render of the approved tree packs, not a hand-painted oil. Pages 1–3 provenance and
  method are in the external folder's `README-constraints.md`; page 0's are below.
- The directory name `tests/intro-three-page/` and the `INTRO-THREE-PAGE` summary marker were kept, to avoid renaming
  paths other tooling may reference. The marker now reports `pages=4`.
- Once this branch lands, the earlier local-only V2 branch `feat/multi-2d-intro-age-height-v1` (`6a09f3b8`) is
  superseded and should not be combined separately.

## Page 0 revision (after the first independent review)

The first review (`review/multi-2d-intro-v2-title-ageheight-v1`, APPROVE) covered the Option C painting and the
original two-line title. After that the owner rejected Option C and, over several rounds, directed a new page 0. The
owner chose this version of the painting and asked for the title to be redesigned to fit it ("way cooler and
professional looking"; the words unchanged), choosing placement option 3 (a big stacked lockup down the left). Changed in this revision:

- `src/Ui/multi/intro/art/ccf-intro-page-0-title-2560x1440.webp`: the new painting (pins above).
- `src/Ui/multi/multi.html`: the `<h2 class="title0">` now holds three spans, `The `, `Continuous Cover `, `Forester`.
  The words and the heading's text content ("The Continuous Cover Forester") are unchanged.
- `src/Ui/multi/intro/intro.css`: the title lockup and shade described under Files.
- `tests/intro-three-page/check-intro-contract.mjs` and `run-intro-three-page.mjs`: the new markup, CSS, position,
  three-part font and size checks, and the new art size and hash.

The painting: eye level on a gravel forest road in autumn. Tall Scots pine and Sitka frame the left and beech the
right, and a small regenerating clearing with a roadside timber stack lies on the left farther up the road. The forest
floor has moss, ferns and bramble, and the trees are of mixed ages. Method: Blender 4.5 Cycles of the approved packs
(Sitka, Scots pine, sessile oak, beech, hawthorn, regeneration, deadwood; master models within 220 m, autumn colour and
leaf translucency set in the scene only), then the same painted sky/haze, Kuwahara and paint finish as pages 1–3.
Scene and finishing scripts are in the workshop's `tools/` (outside Git). Positions and species mix are an art
arrangement, not simulation output.

Delta review (`DELTA-REVIEW-PAGE0.md` on the review branch, Gemini 4 Neon) APPROVED `1b725155` with 0 blocker, 0 major,
2 minor and 2 nit. All four were then fixed in the contract test and this document: a whitespace-tolerant title
uniqueness check, and per-rule CSS checks (comments stripped) for the decorative shade's `pointer-events:none` and the
tracked Figtree capitals; the stale "Option C" heading and comments.

After that delta review the owner clarified they meant placement **option 3**, not option 4. The lockup was switched to
option 3 (same parts, colours and shade; stacked down the left, "Continuous / Cover" on two lines at 9.6cqw, bottom
12cqw), with the contract and browser position and size checks updated to match. All intro gates were re-run: build
0/0, module graph PASS, contract 142/0, browser 188 checks at both viewports, race 15/15, theme 27, helper 9,
`git diff --check` clean. A fresh delta re-check covers this follow-up.
