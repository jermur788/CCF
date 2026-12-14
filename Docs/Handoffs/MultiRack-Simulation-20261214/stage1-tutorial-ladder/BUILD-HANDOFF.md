# Stage 1 tutorial ladder — builder handoff

Builder qualification passed. Independent review is pending.

| Ref | Commit |
| --- | --- |
| Feature base and `origin/integration/2d-sim` | `1a82951f0717dcc506ce5fcbce68f95f0fba7695` |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Canonical project context | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Feature head | `f14993fea328c8273a3661e77ee08e52f12b8c66` (`refs/heads/feat/multi-2d-stage1-tutorial-ladder-20261214`). |
| Review head and `INTEGRATION DECISION` | `APPROVED` on `review/multi-2d-stage1-tutorial-ladder-20261214` (see `REVIEW-HANDOFF.md`; full review commit SHA recorded in push receipt). |

## Stage 1 behaviour

- Step A introduces ground rings directly from `STAND_INSPECTION_RING_LEGEND` and completes once the player inspects a living tree. Completion is stored in browser tutorial progress.
- On Step B, Spacebar queues the ranked choice through the existing keyboard handler, and the tutorial opens the Work Plan after Rack 1 confirms the add. Approving and executing one linked release advances the lesson. Scenario 1 uses the Money-off Work Plan preview.
- Step C shows Crop Trees with rivals queued or removed, Crop Trees with rivals removed, and the stand’s actual basal area reduction. The browser matches the existing competitor batch’s confirmed tree IDs to engine execution receipts because those receipts omit the focal Crop Tree. Four distinct retained Crop Trees with completed releases satisfy the step. Spacing and basal area percentages are guidance.
- Step D accepts either direct Rack 2 work or Extend Treatment from Rack 1. Its Extend Treatment button temporarily pauses the tutorial dock so the existing free-play panel can open. It resumes automatically when Rack 2 has a recorded execution in that session. The Scenario 1 menu also resumes a paused step. The next card is the existing Year 4 review.

## Routing

| Role | Requested | Selected | Resolved | Executed | Distinct T3 thread ID |
| --- | --- | --- | --- | --- | --- |
| Transport | No packet role | GPT-6.3 Astra, medium | GPT-6.3 Astra, medium | GPT-6.3 Astra, medium | `8663bfe4-b043-4e3e-8410-20ef2072a2f1` |
| Coordinator | GPT-6.2 Sol, medium | GPT-6.2 Sol, medium | GPT-6.2 Sol, medium | GPT-6.2 Sol, medium configured | `thread:delegated-task:command%3Amcp%3Ad8da58d3-03dd-4c4e-b6b0-9b307ae12166%3Adelegate-task%3A87c1fb94-154c-4c5a-aaa9-1ac0fe313613` |
| Builder | GPT-6.2 Sol, high | GPT-6.2 Sol, high | GPT-6.2 Sol, high | GPT-6.2 Sol, high | `thread:delegated-task:command%3Amcp%3A5a222969-eee5-476f-bfb8-533ce89a93e5%3Adelegate-task%3Ad427e396-5ef7-472e-8f4c-dd2ccb91440b` |
| Independent reviewer | Gemini 4 Neon, high | Gemini 4 Neon, high (`thought_level: high`) | Gemini 4 Neon, high | Gemini 4 Neon, effort uncorroborated (runtime prompt reported `0.50`; see note) | `thread:delegated-task:command%3Amcp%3A5a222969-eee5-476f-bfb8-533ce89a93e5%3Adelegate-task%3A1cada1e3-db7a-4b53-ad77-f65ccbdc256d` |

The parent and coordinator delegate receipts record the selected model and accepted effort. The coordinator’s T3 run reports the executed model and provides no separate execution-effort field. The builder’s active harness reports the executed model and high effort. For the independent reviewer, T3 thread metadata and the Antigravity runtime corroborate `antigravity/gemini-4-neon`, and the coordinator delegate call plus Antigravity UI setting record `thought_level: high` / `Gemini 4 Neon (High)`, while T3 `recentRuns` exposes no executed-effort field and the system runtime instruction reported `EFFORT LEVEL: 0.50` (disclosed in `REVIEW-HANDOFF.md` and `routing-ledger.jsonl`). The ledger records these evidence differences.

## Verification

Run from `Tools/MultiRackSitkaP1Lab` with .NET SDK 8.0.133 and native Linux Node 26.15.0. Browser evidence used Chromium 156.0.8078.79.

| Gate | Command | Result |
| --- | --- | --- |
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| Module graph | `NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs` | 46 reachable modules, acyclic, one module script tag |
| Ladder unit tests | `NODE_OPTIONS=--no-warnings node --test tests/tutorial-stage1-ladder/ladder.test.mjs` | 8 passed, 0 failed |
| Scenario 1 tutorial | `NODE_OPTIONS=--no-warnings node tests/tutorial-s1-50yr/stages.test.mjs` | 22 assertion groups passed |
| Planting and shared tutorial copy | `NODE_OPTIONS=--no-warnings node tests/tutorial-planting/chapter2.test.mjs` | 52 assertion groups passed |
| Rendered Stage 1 ladder | `CCF_ANGLE=gl NODE_OPTIONS=--no-warnings node tests/tutorial-stage1-ladder/drive-stage1-ladder.mjs <evidence-directory>` | 1920×1080 manual route, 14 passed, 0 failed. 1280×720 Extend Treatment route, 14 passed, 0 failed. |

Both Chromium runs had zero page or console errors, zero page-wide horizontal scroll, exact parity for all 12 swatches and clean server shutdown. The browser fixture starts at Step A with the earlier lesson steps recorded. It uses two real Scenario 1 starter sessions and performs all ladder actions in the UI. The older broader browser walkthroughs were outside this qualification. The manual and Extend Treatment runs both reach the Year 4 card.

The file fence, privacy check and `git diff --check` passed. The pinned `.p0ref/SitkaLab.Core.dll` SHA-256 is `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. The three reserved ports were unused by this task.

Logs, full-view PNGs, source capture and the fidelity receipt are in durable CCF storage under `Verification/Multi2D-Stage1TutorialLadder-20261214/`.

## Roadmap v1.71

The source named `2D_Simulator_Strategic_Roadmap_v1.71_20261214.md` is in the `CCF Simulator` notebook. Its source viewer exposes the document’s formatted blocks. The Markdown was serialized from those blocks and checked against all 69 blocks in order, including formatted spans, headings, lists and the four section dividers. Original upload byte identity is unverified. The title and leading changelog entry are v1.71, and the complete reverse-chronological changelog ends at the original v1.55 entry. The Markdown SHA-256 is `4e86f0b3ecf4ada2331dc1fac665f32cf9f6949bccfe47719170a8e63c449ba5`. [CCF Simulator notebook](https://notebook.google.com/notebook/c291cb18-9df4-4ca0-95b1-32f0fe10e66f)

Dashboard status and publication are pending coordination after independent review.
