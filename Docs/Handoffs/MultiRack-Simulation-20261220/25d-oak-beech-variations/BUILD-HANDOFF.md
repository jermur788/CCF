# Fourteen oak and beech forms in the angled stand view

Primary Builder • 20 December 2026 • ready for independent review • unmerged

Branch `feat/multi-2d-25d-oak-beech-variations-20261220` starts at context `282328326b3c2ec7479ec8c3f38f3c027c848761`. The final implementation and test SHA in the routing ledger is `2689fad076ae17ad748e9da807dea326071b53ab`. The last commit adds only this handoff, the ledger and screenshots. Its SHA is in the builder return and can be resolved from the repository root with the following command. A commit cannot include its own content hash.

```sh
git log -1 --format=%H -- Docs/Handoffs/MultiRack-Simulation-20261220/25d-oak-beech-variations/BUILD-HANDOFF.md
```

## What changed

- The offline converter reads the 14 approved FBXs at `81f36cf9e09f58e2dfda72b3da1ecdae361f50f7` through Git. It checks slot names and triangle counts against the Unity import and verifies the supplied PNG bytes against the original Pass 5 packs. The FBX reader ignores only the known material texture links. It never follows source paths in the FBXs. The Sitka primitive encoder now accepts an optional material table.
- Each species gets one optional geometry pack. Hedgerows still use their original woodland models. All four PNGs per species already matched byte for byte, so the new forms share the existing textures, including normal maps. A failed geometry pack leaves that species on Pass 5. The loader checks mesh-only response length. Existing wildcard routes serve both files.
- The display reads the existing MapFrame. Habitat wins over Crop. Bit 16 of the rack-walk variation hash of the ID with `/form` picks the Habitat or Crop pair. Unmarked shares are 30/25/17/16/12 for Crop A, Crop B, Forked, Swept and Wolf. The frame has no defect, quality or vigour fields. These shapes convey visual variety only. Below 8.5 m for oak or 5 m for beech, Wolf wraps to Crop A. This is the approved fixed threshold approximation to the walk's paint readability check. Planted IDs, juveniles, shelters and deadwood retain their previous paths.
- Each form uses one instanced wood batch and one double-sided leaf batch at every zoom. Oak Crown wood joins Trunk, including on Wolf where Trunk ends at 1.968 m. Vertex colours retain shadow variation. Leaf cutoffs are 0.50 and 0.45, with the existing daylight multipliers. The orientation, height, maximum crown reach, sampled main-stem diameter and shared morph follow the Sitka fit path. The source soil pivot stays on the terrain, with the original 4–5 cm of buried mesh before scaling. The turntable already copies the morph. No Core, save, Unity asset, route, package or input changes.
- The first probe found central gaps in the old procedural oak proxy and a foreground tree blocking a shallow ray. The repaired volume fits the inner 80% of crown radius and the scaled leaf height. Wood joins the raycast list. The probe now looks down between rows for trunks. The material counter tracks actual mesh materials and excludes the renderer's shadow-pass substitutes.

## Source and rights

See `assets/broadleaf-forms-provenance.json` for the pinned source wording, file hashes, triangle breakdown and measured profiles, from `Docs/Handoffs/Unity-OakBeech-Variations-20261218/PROVENANCE-AND-LICENCES.md` at the art revision.

**Commercial clearance for these files is not established. It remains an owner decision.** Publication requires separate owner approval.

## Measurements

Decimal MB. All 12 previous binaries are byte-identical.

| Pack | Before | After |
|---|---:|---:|
| asset.bin | 2.475304 | 2.475304 |
| beech.bin | 8.582306 | 8.582306 |
| beechforms.bin | 0.000000 | 4.417132 |
| deadwood.bin | 3.092799 | 3.092799 |
| ground.bin | 2.814589 | 2.814589 |
| hedgebank.bin | 3.721844 | 3.721844 |
| hedgerow.bin | 4.869827 | 4.869827 |
| oakforms.bin | 0.000000 | 4.998241 |
| pathroad.bin | 5.535290 | 5.535290 |
| pine.bin | 4.271089 | 4.271089 |
| regen.bin | 2.564472 | 2.564472 |
| sessile-oak.bin | 15.543621 | 15.543621 |
| sitka-spruce.bin | 19.378413 | 19.378413 |
| sitkaforms.bin | 5.715274 | 5.715274 |
| **Total** | **78.564828** | **87.980201** |

The custom Forest Maker stand uses three racks, 60 × 48 m, seed 20261204, age 22, 900 stems/ha, 20% each oak and beech. The opening fetch rose from 68.636468 to 78.051841 MB. Timings are the median of 31 frames with GPU readback on Intel UHD 630, Mesa ANGLE gl, Chromium 159, with no second test browser. Timing varies with machine load. The table records the screenshot run on the implementation SHA. The return reports the rerun after committing evidence.

| Viewport | Calls before → after | Triangles before → after | Median ms before → after |
|---|---:|---:|---:|
| 1920 × 1080 | 75 → 85 | 5,976,998 → 6,216,226 | 72.1 → 70.4 |
| 1280 × 720 | 75 → 85 | 5,976,998 → 6,216,226 | 58.6 → 62.4 |

Both viewports showed 68 → 83 geometries, 61 → 88 textures and 27 → 21 programs. Five rebuilds and actual advances from year 0 through 2 held the same counts. After warming the remaining forms, four switches between the year-2 stand and the spaced mixed frame returned to 94/100 and 95/98 geometries/textures respectively, with 35/39 scene materials, eight tracked form materials and 25 programs. Destruction left zero geometries, textures and tracked form materials. The switches use alternate MapFrames on one mounted renderer. The years use actual engine commands.

## Verification

Run from `Tools/MultiRackSitkaP1Lab` on Linux. Use Node 22.22.1, Python 3.15.2 and an installed Playwright module with `PLAYWRIGHT` pointing to its index.mjs. The SDK was isolated in scratch because the repository's latestPatch setting otherwise selected 8.0.134. The reference DLL was copied read-only and remained ignored. No reference rebuild.

```sh
export NODE_OPTIONS=--no-warnings CCF_ANGLE=gl CHROME=/usr/bin/chromium-browser
V=src/Ui/multi/map/view25d
T=tests/view25d-oak-beech-variations
H=../../Docs/Handoffs/MultiRack-Simulation-20261220/25d-oak-beech-variations
S=$(mktemp -d)
dotnet --version
timeout 180s dotnet build MultiRackSitkaP1Lab.sln -c Release --disable-build-servers
timeout 180s dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
timeout 180s node build/2d-gate/module-graph.mjs
timeout 180s python3 -I -B $V/assets/pack-sitka-forms.py --check
timeout 180s python3 -I -B $V/assets/pack-broadleaf-forms.py --check
(cd ../..; timeout 180s python3 Tools/MultiRackSitkaP1Lab/tests/view25d-tidy/check-payload-byte-identity.py 282328326b3c2ec7479ec8c3f38f3c027c848761 HEAD --broadleaf-forms)
timeout 180s node tests/view25d-tidy/test-tree-manifest.mjs
timeout 180s node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs
timeout 180s node $T/test-broadleaf-forms.mjs
timeout 180s node $T/drive-broadleaf-forms-browser.mjs $S --screenshots $H/screenshots
timeout 180s node --input-type=module -e 'import {withFreshServer} from "./tests/shared/chromium-boot.mjs"; import {spawnSync} from "node:child_process"; await withFreshServer(({url})=>{process.exitCode=spawnSync("node",["tests/view25d-management-graphics/drive-ui-controls.mjs","--url",url,"--viewport","1280x720"],{stdio:"inherit"}).status??1},{extraArgs:["--multi-experiment=ma-1-mixed"]})'
```

The baseline ran before edits. The hover driver passed 39/39, including UC-11c and UC-07i. The manifest passed 22 assertions. The unmodified identity command with `HEAD HEAD` passed 10 blocks and 72 items. Launching with only the experiment flag initially timed out on the blank start. Creating the seeded woodland through the API fixed the setup. The scratch baseline used the Sitka driver's benchmark and rebuild checks with this recipe. The new driver supports the same baseline with `--label before` against a base UI DLL. No required baseline check failed.

Recorded checks for the builder lane, with the exact final rerun in the return.

```text
8.0.133
Build succeeded. 0 Warning(s) 0 Error(s) (both Release builds)
MODULE-GRAPH PASS: 48 modules, acyclic, all reachable from main.js, 1 module script tag
CHECK geometry.js SITKAFORMS block and packs/sitkaforms.bin reproducible: PASS
CHECK sitka-forms-provenance.json matches (python/zlib/workshop cross-check ignored): PASS
BROADLEAF-FORMS PASS: 14 models, 8 shared PNGs, 2 packs and provenance
PASS 12 existing packs and original manifest entries, changed []
BYTE-IDENTITY PASS: 10 payload blocks, 72 embedded items compared (base 28232832 vs HEAD)
TREE-MANIFEST PASS: 22 assertions
HEDGEROW-HAWTHORN-OAK-BEECH PASS: 36 assertions
BROADLEAF-NODE PASS: 26 checks
BROADLEAF-FORMS-BROWSER PASS (after): 18 passed, 0 failed
UI-CONTROLS-DRIVER [1280x720]: PASS (39 passed, 0 failed)
```

All seven hedge envelopes contained their vertices. Zero protrusions across five layouts, worst clearance 1.150 m. Both browser sizes submitted all 14 wood and leaf pairs, with 28/28 correct picks each, zero GL, console, CSP, HTTP or failed-request errors. The Node suite also injects a missing oak pack and verifies independent fallback.

Repository checks at root, with the personal identifiers supplied by the local environment. The privacy scan covers additions, commit identities/messages and printable binary strings, with manual review of the added text.

```sh
set -e
base=282328326b3c2ec7479ec8c3f38f3c027c848761
git diff --check "$base"..HEAD
git diff --name-only "$base"..HEAD | grep -Ev '^(Tools/MultiRackSitkaP1Lab/(src/Ui/multi/map/view25d/|tests/view25d-(oak-beech-variations|tidy)/)|Docs/Handoffs/MultiRack-Simulation-20261220/25d-oak-beech-variations/)' && exit 1
echo "FENCE PASS: $(git diff --name-only "$base"..HEAD | wc -l) paths"
login=$(id -un)
account=$(git remote get-url origin | awk -F/ '{print $(NF-1)}')
{ git diff -U0 "$base"..HEAD | grep '^+'; git log --format='%an %ae %cn %ce %B' "$base"..HEAD; git diff --name-only "$base"..HEAD | grep -E '\.(bin|png)$' | xargs strings -n 3; } | grep -E "(/ho[m]e/|/Us[e]rs/|/med[i]a/|[[:alpha:]]:[\\\\]Us[e]rs|\\b($login|$account)\\b)" && exit 1
echo "PRIVACY PASS: 0 matches"
dll=Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
test -z "$(git ls-files "$dll")"
echo "9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  $dll" | sha256sum -c -
```

An additional case-insensitive search found a coincidental three-byte sequence at offset 309047 in a beech unsigned 16-bit mesh array. This is numeric data. The exact login search returned zero hits.

Expected results are a clean diff, 23 in-fence paths, zero privacy matches and the original untracked DLL checksum.

## Screenshots and review limits

- [Mixed stand at 1920 × 1080](screenshots/after-mixed-1920x1080.png) and [1280 × 720](screenshots/after-mixed-1280x720.png)
- Sessile oak [Crop](screenshots/oak-crop_a.png), [Wolf](screenshots/oak-wolf.png), [Habitat](screenshots/oak-habitat_cavity.png)
- European beech [Crop](screenshots/beech-crop_a.png), [Forked](screenshots/beech-forked.png), [Habitat](screenshots/beech-habitat_rot_fungi.png)

The six close-ups isolate the probe specimens. Visual approval remains with the owner. Picking uses the wood and crown volumes, with the usual Three.js limitation that instance raycasts use unmorphed wood. DBH is checked against the interpolated profile and supplied influence, with clamping outside the sampled heights. No per-pixel alpha picking or independent field measurement. No Unity, Core.Tests, Phase1.Save.Tests, selftest, full 2D gate or other GPU run. Older tests outside the fence that hard-code the previous generated block list or Pass 5 living forms may need updates. No integration or merge.
