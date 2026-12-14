# Task 2 — Stand Inspection and rack-locked controls

Base `4bc0fddd88b6d1eff085f60077e44749754d6087` on `origin/integration/2d-sim`. Feature branch `feat/multi-2d-stand-inspect-rack-tab-ring-key-20261214`.

- **Inspect a living tree.** `I`, middle-click and the Tree Inspector button all frame the selected tree. This includes an unmarked stem, a candidate, a Crop Tree or a Habitat Tree. The view can open while the competition report is loading. It adds rivals when the matching report arrives and excludes dead trees and felled stumps from living-tree inspection.
- **Cycle within the rack.** `Tab` and `Shift+Tab` wrap within the active rack. Candidate filters and marked Crop Trees retain their existing priority. When inspection is open and neither applies in the rack, Tab cycles its living trees. `Q`, `E`, cross-rack tree clicks and Extend Treatment still provide deliberate rack changes.
- **Keep the camera in inspection.** Cycling changes the selected tree and glides the camera from its current angled pose to the next tree. The inspection stays open as its subject and competition marks update. Reduced motion lands on the new subject immediately.
- **Clear the crowns and explain the rings.** The 3D Crop Top Wire and the SVG rival crown outlines were removed. The floor rings, numbered competitor badges, contrast and tree picking remain available. The key shows the ring colours present in the inspection and wraps below the heading.

## Task 3 reuse

Import `STAND_INSPECTION_RING_LEGEND` from `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js`. Each frozen descriptor has `key`, `label` and `colour`, with `dashed: true` on dashed ground-ring swatches. The page uses the keys present in the renderer's inspection layer. The rival swatches follow the existing ground-ring colours by engine rank, matching the numbers in the view.

| Key | Label | Colour | Line |
| --- | --- | --- | --- |
| `selected` | Selected tree | `#ffffff` | Solid |
| `crop` | Crop Tree | `#f5d57a` | Solid |
| `habitat` | Habitat Tree | `#6fbf73` | Solid |
| `competitor-1` | Rival 1 | `#e07a5f` | Solid |
| `competitor-2` | Rival 2 | `#e9a03b` | Solid |
| `competitor-3` | Rival 3 | `#c9c25a` | Solid |
| `competitor-4` | Rival 4 | `#5fb3a1` | Solid |
| `competitor-5` | Rival 5 | `#86a6dc` | Solid |
| `potentialCrop` | Crop candidate | `#ffc23d` | Solid |
| `potentialHabitat` | Habitat candidate | `#7be89a` | Solid |
| `large` | Large neighbour | `#c5d6cc` | Dashed |
| `freed` | Fell preview | `#ffe1b9` | Dashed |

## Verification

Run the following from `Tools/MultiRackSitkaP1Lab`.

| Gate | Command | Result |
| --- | --- | --- |
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| Module graph | `NODE_OPTIONS="--no-warnings --max-old-space-size=4096" node build/2d-gate/module-graph.mjs` | 46 reachable modules, acyclic, one module script tag |
| Wave 2 unit checks | `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | 21 passed, 0 failed |
| Time and shortcut checks | `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | 52 passed, 0 failed |
| Stand view suites | `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <external-evidence-directory>` | 30 passed, 0 failed |
| Edge CDP | `CHROMIUM=<edge-binary> WAVE2_ANGLE=gl node tests/wave2-stand-inspection/drive-wave2.mjs <external-evidence-directory> --task2` | 24 passed, 0 failed, 0 fatal across 1920×1080 and 1280×720 |

The focused Edge run uses a four-rack woodland with Crop Trees in two racks. It checks all three inspection entry points, forward and reverse wrapping, camera retargeting without an inspection close, cross-rack selection, `Q` and `E`, and the visible ring key with all five badges. Both captures were reviewed for clearance around the subject and badges. The earlier broad tutorial walkthrough timed out on its Observe step before reaching inspection. Extend Treatment was checked in source and was outside the focused browser run.

The pinned reference DLL SHA-256 is `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. The diff and file-fence audits passed. The protected refs were checked against the packet and the protected ports were left alone.
