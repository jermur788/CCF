# Inspector portraits for Scots pine, Downy birch and Common alder · builder handoff

2026-12-24 · Builder · Pushed to the feature branch only · Not merged, no PR · Unity not launched

| Item | Value |
| --- | --- |
| Base | `fdc07a3967edda824a7738d28082cd73c81c1a45` |
| Feature branch | `feat/multi-2d-inspector-portraits-pine-birch-alder-20261223` |
| Code commit the checks ran on | `7ad5f9e37cc08ebee353112398e8c9b92b9db5e4` (this file and the screenshots were committed after it) |
| Toolchain | .NET SDK 8.0.133, Node 22 (`NODE_OPTIONS=--no-warnings`), system Chromium headless over raw CDP (no Playwright) |
| `.p0ref` | `SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, not committed |

## What changed

- **`src/Ui/multi/panels/tree-illustrations.js`**: 12 new inline SVG portraits in the Version A "Botanical Ink & Wash" style. They cover Scots pine, Downy birch and Common alder, each as Woodland, Crop Tree, Pruned and Habitat Tree.
  - Keys are `scots-pine`, `downy-birch` and `common-alder`. All three were confirmed live in `ecology.speciesByTreeId`.
  - The first 12 strings are byte-identical, and the test pins all 24 hashes. One header comment line was added.
  - Pine: platy grey lower bark turning orange higher up, and a flat umbrella crown of tufted blue-green pads. Habitat shows a woodpecker hole and a silvered snapped limb.
  - Birch: chalky white bark, dark lenticels, a dark rough base and an airy crown. Habitat shows peeling papery bark, a fork with a rot pocket and pale bracket fungi.
  - Alder: dark fissured bark, root flare and a dense, dark, rounded-conical crown. Habitat shows a heart-rot hollow, moss and a broken limb.
- **`tree-portrait.js`** and **`inspector.js`** (line 142): stale comments only. The lookup was already generic, so no logic changed. The order is still Habitat → Crop → Pruned → Woodland, decided from engine state.
- **Tests** in `tests/inspector-portraits/`:
  - `inspector-portraits.test.mjs` (extended). It covers:
    - exact sha256 for all 24 strings;
    - a 4,000–10,240 byte window;
    - a strict XML parse;
    - ids unique across all 24, with each species' prefix, and every reference resolving inside its own SVG;
    - all four states for all six species;
    - leaving the portrait out for dead, felled, unsupported and not-yet-loaded trees. The unsupported example is now `rowan`, replacing Scots pine.
  - `contact-sheet.mjs` (new): draws the contact sheets from the live module strings.
  - `live-check.mjs` (new): the real-browser check described below.

New SVG sizes (bytes):

| Species | Woodland | Crop Tree | Pruned | Habitat Tree |
| --- | --- | --- | --- | --- |
| Scots pine | 9,865 | 9,962 | 8,818 | 9,905 |
| Downy birch | 9,583 | 6,930 | 8,227 | 9,640 |
| Common alder | 7,596 | 8,737 | 6,669 | 9,567 |

## Checks (all on `7ad5f9e3`, run from `Tools/MultiRackSitkaP1Lab` unless stated)

| Check | Command | Result |
| --- | --- | --- |
| 1. Release build | `dotnet ~/.dotnet/sdk/8.0.133/dotnet.dll build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` | Build succeeded, 0 Warning(s), 0 Error(s) |
| 2. Module graph (repo root) | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | MODULE-GRAPH PASS: 53 modules, acyclic |
| 3. Unit test | `node tests/inspector-portraits/inspector-portraits.test.mjs` | 29 passed, 0 failed |
| 4a. Live 1920x1080 | `CHROMIUM=/usr/bin/chromium-browser DOTNET=$(command -v dotnet) node tests/inspector-portraits/live-check.mjs --only=1920 --shots <dir>` | 60 passed, 0 failed |
| 4b. Live 1280x720 | same with `--only=1280` | 60 passed, 0 failed |

What the live check does at each size:
- It starts a fresh server on an ephemeral loopback port (not one of the reserved ports) with a fresh browser profile.
- It opens the real wet-valley birch/alder preset, then the Scots pine preset.
- For one tree of each new species, it uses the real inspector buttons to show Woodland, then Crop Tree (gold frame), then Crop removed, then Habitat Tree (green frame).
- It shows Pruned after a real Prune order is approved and executed, and checks that the engine recorded a pruning lift.
- It switches to a tree felled by a real Fell order and back.
- It advances real engine years (`api/multi/year/advance`, the endpoint behind Advance Year) until the engine kills a pine: 7 years, status NaturalDead. It then switches to that tree and back.
- At every step it checks:
  - the frame size (64x76 or 56x66) and the accents;
  - the viewBox, `aria-hidden` and `focusable=false`;
  - that ids are local and unique;
  - no gap where the portrait is left out;
  - no horizontal scroll.
- At the end it checks for zero console errors, exceptions, CSP reports, failed loads, 404s and 5xx.

The 1280 result comes from a second run on the same commit. The first 1280 run shared the CPU with the 1920 run and failed one wait: one page freeze lasted over 10 minutes after the pine Fell order. Its last portrait check had passed (41 passed, 1 failed). Run alone, it passed 60/0.

## Screenshots (`screenshots/`)

- `contact-sheet-true-size-1to1.png`: true size, 1:1. Six species × four states at 64×76 and 56×66, in colour and then greyscale, with the live frame accents, drawn from the live module strings.
- `contact-sheet-ENLARGED-3x-not-true-size.png`: enlarged 3×, labelled as not true size.
- At both sizes, `live-<size>-…` from the real inspector:
  - `downy-birch-woodland`;
  - `downy-birch-pruned` (real engine);
  - `scots-pine-crop`;
  - `common-alder-habitat`;
  - `scots-pine-felled-no-portrait`;
  - `dead-tree-no-portrait`.
- `live-1920x1080-sitka-spruce-title-clip-control.png`: see the known issue below.

## Engine state versus test state

- Live: everything ran on real engine state. Woodland, Crop and Habitat were set through the real buttons, Pruned and Felled through real executed orders, and the dead tree through real engine years. No live step used test state.
- The unit test uses fixture state (no engine) for the same priority, omission and remount rules across all six species.

## Not tested

- Unity (not launched), Core.Tests, Phase1.Save.Tests, `selftest.sh`, the Calibration Workbench suites and the tutorial browser sweeps. All were skipped as the task said.
- Real GPU rendering. The browser used software WebGL (SwiftShader), which freezes the page for minutes after a woodland redraw on this busy 6-core machine. The check waits up to 10 minutes per step. A click is only repeated when the page is steady and the engine shows no effect; that never happened in the passing runs.
- Themes other than the default Mist & Ink.

## Known issue found, not fixed (outside this task's files)

At 1920x1080, a tree title with a three-digit number ("Rack 1 · Tree 182") is cut off on the right by the `.ref-id` box beside the portrait.
- This is laid out by `multi.css`, which this task may not touch.
- It happens the same way for unchanged Sitka spruce (Tree 104 in the control screenshot), so it existed before this change.
- It did not happen at 1280x720. One- and two-digit titles fit.
- The live check records it separately and proves it with the Sitka control, rather than failing the portrait checks.
