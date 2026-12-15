# Wave 3 Stage 1 tutorial and controls

**Independently approved and qualified for the single-integrator combine.**

| Reference | Value |
| --- | --- |
| Feature | `feat/multi-2d-wave3-stage1-tutorial-and-icons-20261215` |
| Tested source, tests and roadmap | `de8bc9d7b64e5650e98486036cfc71780ce6f5e5` |
| Integration base | `0ce7583e83b2190cfad9546f3a891febb287342b` |
| Context | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Protected main | `bdeb6a324acaf4129c10fb0846faac8b64974360` |

## What players see

Stage 1 has 14 steps. Step 3 gives a short tree reading. Step 4 combines rack focus, Crop Candidates and retaining a Rack 1 tree. The first release requires a queued rival linked to a Rack 1 Crop Tree. A Rack 2 mark is refused during that first choice. The competition card can pass immediately when a report is already available.

**Good first example** is optional. Its button centres the camera without marking. The guide reads existing competition reports and Style 1 Field Tags. It prefers coarse upper or level rivals, excludes shielded, suppressed, dead and queued rivals, then uses rank and tree ID for stable ordering within a form. Reports are reused for the same woodland source, with live eligibility checked again after plan changes. The pointer has no hit target. No new forestry calculations, saved fields, service routes or dependencies were added.

The live starter had 19 eligible Rack 1 candidates with 95 ranked entries. Of the 22 above or level, none was coarse. The example therefore shows R1-118 with its unshielded rank 1 rival, minor sweep ▲ above. The lesson teaches how to spot a coarse wolf tree without mislabelling this one. The browser chose another tree, R1-1, and drafted its release. The coarse preference and shield exclusions also have controlled unit fixtures. See `example.log` for the starter readings.

The Habitat Tree visit holds the card and the 12-swatch key inside Stand Inspection. Opening enables Next. Next and Close both return through the existing close action. No felling is required during the visit. The visit flag is session-local. The remaining instructions use Overhead and direct the player to draft four distinct Rack 1 releases, then use Q/E or the dedicated Extend Treatment tab for Rack 2. One Work Plan approval and execution covers both racks. Camera choice stays under player control.

The Year 4 card directs the player to Results and the Visual Review Snapshot. The guided display shortens the existing Wave 2A tile label to **Mean DBH gain**. Its underlying quadratic mean reading is unchanged. History remains in the top bar and Stage 1 can finish without opening it. The later History lessons retain their own steps.

The dock uses inline 20 px Cut corners graphics from the approved Wave 1 preview. All 25 supplied designs were compared with the source SVGs. Rack and Extend Treatment use matching custom button outlines. Each graphic is hidden from assistive technology and paired with its text. The same renderer covers later lessons and the folded prompt.

## Scope

All lab paths are relative to `Tools/MultiRackSitkaP1Lab`.

- UI under `src/Ui/multi/` changed in `main.js`, `multi.css`, `store.js`, `map/view25d/adapter.js` (pointer only), `tutorial/curriculum.js`, `tutorial/runner.js` and `tutorial/lessons/01-reading-releasing.js`.
- Tests under `tests/` changed in `tutorial-s1-50yr/stages.test.mjs`, `tutorial-planting/chapter2.test.mjs`, `playtest-camera-rack1-recovery/drive-playtest-fixes.mjs`, `stage1-playtest-polish/{drive-stage1-polish,stage1-polish.test}.mjs`, `tutorial-stage1-ladder/{drive-stage1-ladder,ladder.test}.mjs`, `wave2-stand-inspection/{drive-wave2,wave2-stand-inspection.test}.mjs` and `wave3-stage1-tutorial/{drive-wave3,wave3.test}.mjs`.
- `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md` is v1.73. Wave 3 takes effect on the shared branch upon approved combine. No existing project dashboard document was found outside protected project documentation. The publication commit adds only this handoff and `routing-ledger.jsonl`.
- Entry was clean. No unrelated changes, protected writes, geometry or surround edits, Field Tag changes, new modules, graph changes or packages. No Unity lease was needed for isolated web work.

## Reproduction and evidence

Run from the lab with Linux Node v26.15.0, SDK 8.0.133 and Chromium 156.0.8078.79. Set `P` to the supplied read-only Wave 1 preview folder and `E` to the external `MultiRack-Wave3-20261215/builder` evidence folder. The table uses paths relative to that folder.

```sh
export NODE_OPTIONS=--no-warnings
dotnet --version
node --version
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
node build/2d-gate/module-graph.mjs
node tests/tutorial-s1-50yr/stages.test.mjs
node tests/tutorial-stage1-ladder/ladder.test.mjs
node tests/stage1-playtest-polish/stage1-polish.test.mjs
node tests/tutorial-planting/chapter2.test.mjs
node tests/wave1-controls-colours-workplan/controls.test.mjs
node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs
node tests/wave2a-panels/panels.test.mjs
node tests/wave2b-wolf-tree-tags/field-tags.test.mjs
CCF_TUTORIAL_SVG="$P/svg" node tests/wave3-stage1-tutorial/wave3.test.mjs
node tests/playtest-camera-rack1-recovery/playtest-fixes.test.mjs
CCF_ANGLE=gl node tests/wave3-stage1-tutorial/drive-wave3.mjs "$E/verified" 1920x1080 1280x720
stat -c '%a' .p0ref/SitkaLab.Core.dll
sha256sum .p0ref/SitkaLab.Core.dll
git ls-files '.p0ref/*'
```

| Check | Result | Log |
| --- | --- | --- |
| Release | 0 warnings, 0 errors | build.log |
| Module graph | 46 reachable modules, acyclic, one module script | graph.log |
| Tutorial 50 years | 24 groups passed | stages.log |
| Stage 1 ladder | 8 passed | ladder.log |
| Stage 1 polish | 11 passed | stage1-polish.log |
| Tutorial planting | 52 passed | chapter2.log |
| Wave 1 | 4 passed | controls.log |
| Wave 2 Stand Inspection | 21 passed | wave2-stand-inspection.log |
| Wave 2A | 6 passed | panels.log |
| Wave 2B | 7 passed | field-tags.log |
| Wave 3 including original SVG comparisons | 8 passed, 0 skipped | wave3.log |
| Additional camera and Rack 1 regressions | 3 passed | playtest-fixes.log |
| 1920×1080 | 147 full + 78 Close = 225 assertions, 50 groups, 0 failures | verified.log |
| 1280×720 | 147 full + 80 Close = 227 assertions, 50 groups, 0 failures | verified.log |
| Syntax and Git scope | 17 JS files syntax checked, 21 total publication paths | scope-source.log, scope-final.log |
| Remote head and tracking | Feature push and remote readback | publication.log |

Each full run starts from the opening screen. Both take Next and Extend Treatment. Fresh focused runs resume at the visit and use Close, then manual Rack 2 carry on desktop and Extend Treatment on laptop. The driver checks live controls, the wrong-rack refusal, alternate release, retained draft, one execution, year jump, Snapshot and History deferral. It checks all 27 control variants, dimensions, text alternatives, visible card and page width, and browser events. The final four sessions had no page or console errors or horizontal overflow. Each isolated ephemeral server stopped on SIGINT with empty stderr. The harness removed its temporary profiles and fixture copies.

See `verified/` and `verified/close/` for viewport-prefixed screenshots and events. Useful suffixes include `wrong-rack`, `good-first-example`, `propose`, `inspection-held`, `b-fast-rhythm`, `d-extend-preview`, `e-review-execute`, `snapshot` and `complete`. Earlier development runs are separate. A repeat desktop Close run timed out during Tab cycling in `browser-final.log`. The final driver waits for candidate readiness and keyboard focus, then keeps the popup closed while repeating the marking keys.

The legacy polish, camera recovery and Wave 2 standalone browser drivers were syntax checked only. Their updated fixtures are separate from the Wave 3 browser run, which uses the shared ladder driver. No other browser engine or screen reader was exercised. The ignored reference remained untracked and read-only (0444), SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Core.Tests, Phase1Save.Tests, selftest.sh, the full 2d-gate.sh, pack-trees.py and Unity were excluded by the packet.

## Publication checks

From the repository root, the publication checks use the following commands. The final feature SHA is in the external readback so the handoff does not need a self-referential commit ID.

```sh
base=0ce7583e83b2190cfad9546f3a891febb287342b
branch=feat/multi-2d-wave3-stage1-tutorial-and-icons-20261215
git fetch origin integration/2d-sim main
git rev-parse HEAD origin/integration/2d-sim origin/main
git diff --name-status "$base"..HEAD
git diff --check "$base"..HEAD
git diff --cached --check
git diff --check
git status --porcelain --untracked-files=all
git push -u origin "HEAD:refs/heads/$branch"
git ls-remote origin "refs/heads/$branch"
git status --short --branch
```

## Builder provenance

| Stage | Provider | Model | Effort | Basis |
| --- | --- | --- | --- | --- |
| Requested | codex | gpt-6.3-astra | high | Approved builder packet |
| Selected | codex | gpt-6.3-astra | high | Coordinator routing decision |
| Resolved | codex | gpt-6.3-astra | high | T3 launch receipt and reasoningEffort option |
| Executed | codex | gpt-6.3-astra | high | Active builder runtime self-report |

- Coordinator thread `ff97b9cb-526f-4c46-9292-d47c6248b009`
- Delegated builder thread `thread:delegated-task:command%3Amcp%3A53c75dc4-b5b7-4a75-bbc7-db13066e0dca%3Adelegate-task%3ACCF-MultiRack-Wave3-20261215-builder-01`
- Builder runtime thread `01a279d8-b728-78d1-bb2d-6d09f1468277`
- Builder run `run:thread:thread%3Adelegated-task%3Acommand%253Amcp%253A53c75dc4-b5b7-4a75-bbc7-db13066e0dca%253Adelegate-task%253ACCF-MultiRack-Wave3-20261215-builder-01:ordinal:1`

The external append-only ledger records the dispatch at `2026-12-15T13:16:37.303774+00:00`. The launch receipt had no executedModel. Independent host confirmation and provider authentication are UNKNOWN. The adjacent ledger records the builder only. Review provenance remains with the coordinator.

## Independent review and combine record

INTEGRATION DECISION: APPROVED

The independent review was published at `3ebd43f8c1dd6ea682c9799a97fcf8a6bc1d0c89` on `review/multi-2d-wave3-stage1-tutorial-and-icons-20261215`. It audited the exact feature head `335ed31495e59137bd4bf1da38b874783e593ab2` and found zero blockers. The review report is preserved on the review branch.

Neon reproduced the 0-warning, 0-error Release build, the acyclic 46-module graph with one module script, all 10 unit suites with 144 assertions and groups, and 225 Chromium assertions at 1920×1080 and 227 at 1280×720. Both sizes had zero console or page errors and zero horizontal overflow. The integrator repeated the build, graph, all 10 unit suites and the protected-file audit in a clean worktree fast-forwarded from the live integration base. Browser evidence applies to the identical tested code and tests. Logs are in `reviewer/` and `integration/` under the external Wave 3 verification root. The read-only reference DLL retained its pinned SHA-256. No tracked project dashboard source was present in the integration branch. External dashboard publication was not verified.

| Role | Requested | Selected | Resolved | Executed |
| --- | --- | --- | --- | --- |
| Coordinator and integrator | codex/gpt-6.2-sol medium | codex/gpt-6.2-sol medium | codex/gpt-6.2-sol medium | codex/gpt-6.2-sol medium, active runtime |
| Builder | codex/gpt-6.3-astra high | codex/gpt-6.3-astra high | codex/gpt-6.3-astra high | codex/gpt-6.3-astra, T3 confirmed model. High is runtime self-report. T3 does not independently report executed effort. |
| Independent reviewer | antigravity/gemini-4-neon medium | antigravity/gemini-4-neon medium | antigravity/gemini-4-neon medium | antigravity/gemini-4-neon medium, T3 executed model `gemini-4-neon-medium` |

- Coordinator T3 thread `ff97b9cb-526f-4c46-9292-d47c6248b009`
- Builder T3 thread `thread:delegated-task:command%3Amcp%3A53c75dc4-b5b7-4a75-bbc7-db13066e0dca%3Adelegate-task%3ACCF-MultiRack-Wave3-20261215-builder-01`
- Reviewer T3 thread `thread:delegated-task:command%3Amcp%3A53c75dc4-b5b7-4a75-bbc7-db13066e0dca%3Adelegate-task%3ACCF-MultiRack-Wave3-20261215-review-01`
