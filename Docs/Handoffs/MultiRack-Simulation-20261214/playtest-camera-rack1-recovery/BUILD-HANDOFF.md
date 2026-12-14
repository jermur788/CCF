# Multi 2D playtest fixes

Independent cross-family review completed on `review/multi-2d-playtest-camera-rack1-recovery-20261214` with `INTEGRATION DECISION`: `APPROVED` (see `REVIEW-HANDOFF.md`). Stop before merging to `integration/2d-sim` or `main`.

| Ref | Commit or branch |
| --- | --- |
| Feature base, the live integration tip at dispatch | `f14993fea328c8273a3661e77ee08e52f12b8c66` |
| Protected main | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Locked project context | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Feature | `fix/multi-2d-playtest-camera-rack1-recovery-20261214` (`9165bf6bf922f7e53d66477a5b4e870eb83ca613`) |
| Independent review | `APPROVED` on `review/multi-2d-playtest-camera-rack1-recovery-20261214` (`REVIEW-HANDOFF.md`) |

The live integration tip advanced to `7c3e9c6ba4577b96613763681d05ed12b095df43` during the build. Its two portrait commits and this feature have no common changed paths. The feature keeps the dispatch base for exact-head review.

## Behaviour and evidence

- Tutorial starts and new woodland sessions fit the current stand geometry in the default angled overview and clear active inspection and camera gestures. Scenario 1 uses both racks on a tutorial start. Bare R resets the camera and Shift+R opens or closes the Work Plan.
- Candidate overlays can offer a first tree in the focused rack while the stand camera stays in place. Inside Stand Inspection they keep the focal tree and pose. Crop candidate rings follow Show Crop Candidates and use the gold ring legend colour. T fits the stand before tilting to overhead.
- The first Crop Tree action and the Then snapshot use Rack 1 and compare marked engine tree IDs with the step's baseline. The first release now lets Tab browse eligible and retained trees inside Rack 1 without an overlay prerequisite. C and right-click share the mark action. Both keep an existing Crop Tree mark on this step. Right-drag remains a camera gesture.
- The base inspection pointer handler returned before it could dispatch a stationary right-click. The builder reproduced this with real browser input. Crop marking now invalidates outstanding rack and competition reads before sending a command on the current fence. Re-read refreshes the selected tree and its competitors from the authoritative stand after a successful recovery.
- A clean base run confirmed C immediately after leaving Stand Inspection at 1280×720. The historical transport failure did not recur in that run. Qualification deliberately held a competition reply during the immediate C sequence and hid a successful engine reply to trigger the recovery banner. The browser then used Re-read current state to recover the committed Crop mark and complete the release.

## Routing

| Role | Requested | Selected | Resolved | Executed | Distinct T3 thread ID |
| --- | --- | --- | --- | --- | --- |
| Transport | No packet role | GPT-6.3 Astra, high | GPT-6.3 Astra, high configured | GPT-6.3 Astra, high configured | `944b60af-1ded-453e-8060-6acefd3d0e77` |
| Coordinator | GPT-6.2 Sol, medium | GPT-6.2 Sol, medium | GPT-6.2 Sol, medium | GPT-6.2 Sol, medium configured | `thread:delegated-task:command%3Amcp%3A83cf2901-dfe6-437c-a173-43c26633e0cb%3Adelegate-task%3Aad66c650-db93-4ff7-878f-3684a9fceb63` |
| Builder | GPT-6.2 Sol, high | GPT-6.2 Sol, high | GPT-6.2 Sol, high | GPT-6.2 Sol, high (T3 completed `executedModel` + Codex harness) | `thread:delegated-task:command%3Amcp%3A3d03828c-05e0-48c5-9c5e-e821e9ad5c9b%3Adelegate-task%3Acf0743e8-2e1c-488b-af7c-9d663c753e41` |
| Independent reviewer | Gemini 4 Neon, high | Gemini 4 Neon, `thought_level=high` | Gemini 4 Neon, `thought_level=high` | Gemini 4 Neon (runtime metadata; executed effort explicitly unreported by T3, configured `high`, runtime notice `0.50`) | `thread:delegated-task:command%3Amcp%3A3d03828c-05e0-48c5-9c5e-e821e9ad5c9b%3Adelegate-task%3A0d0c446e-ef52-4171-b41b-d26dbad27420` |

The ledger records the owner packet, T3 delegate input and accepted options, T3 executed-model fields, and active harness runtime metadata separately. Transport and coordinator have configured effort evidence and no separate T3 execution-effort field. Post-completion T3 metadata corroborates the builder's `executedModel` (`gpt-6.2-sol`) alongside its active Codex harness effort metadata. For the independent reviewer, T3 `recentRuns` omits `executedModel` while active and exposes no executed-effort field; Antigravity runtime metadata corroborates `gemini-4-neon`, accepted config and UI setting report `high`, and the runtime system instruction reported `EFFORT LEVEL: 0.50`.

## Verification

Run the commands from `Tools/MultiRackSitkaP1Lab` with native Linux Node 26.15.0, `NODE_OPTIONS=--no-warnings`, .NET SDK 8.0.133 from `global.json`, and Chromium 156.0.8078.79. Set `P0_REFERENCE` to an external disposable copy of the pinned assembly and `EVIDENCE` to an external directory.

| Gate | Command | Result |
| --- | --- | --- |
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:P0CorePath="$P0_REFERENCE"` | 0 warnings, 0 errors |
| Module graph | `node build/2d-gate/module-graph.mjs` | 46 reachable modules, acyclic, one module script |
| Stand Inspection | `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | 21 passed, 0 failed |
| Time and shortcuts | `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | 52 passed, 0 failed |
| Scenario 1 | `node tests/tutorial-s1-50yr/stages.test.mjs` | 22 groups passed, 0 failed |
| Planting and shared tutorial | `node tests/tutorial-planting/chapter2.test.mjs` | 52 passed, 0 failed |
| Chapter 3 | `node tests/tutorial-ch3/chapter3.test.mjs` | 19 groups passed, 0 failed |
| Stage 1 ladder | `node --test tests/tutorial-stage1-ladder/ladder.test.mjs` | 8 passed, 0 failed |
| Stage 1 copy and controls | `node tests/stage1-playtest-polish/stage1-polish.test.mjs` | 11 passed, 0 failed |
| 2.5D slice | `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh "$EVIDENCE"` | 30 suites passed, 0 failed |
| Playtest regression units | `node --test tests/playtest-camera-rack1-recovery/playtest-fixes.test.mjs` | 3 passed, 0 failed |
| Browser 1920×1080 | `CCF_ANGLE=gl node tests/playtest-camera-rack1-recovery/drive-playtest-fixes.mjs "$EVIDENCE" 1920x1080` | 13 passed, 0 failed |
| Browser 1280×720 | `CCF_ANGLE=gl node tests/playtest-camera-rack1-recovery/drive-playtest-fixes.mjs "$EVIDENCE" 1280x720` | 13 passed, 0 failed |
| Step D Extend Treatment at 1280×720 | `CCF_ANGLE=gl node tests/tutorial-stage1-ladder/drive-stage1-ladder.mjs "$EVIDENCE/ladder" 1280x720` | 14 passed, 0 failed |

Both viewport runs had zero page or console errors, zero page-wide horizontal scroll, and clean server shutdown. The browser runs seed completed Scenario 1 progress for Replay and earlier read steps for the Rack 1 action. They exercise Harvesting and Habitat with the client configured for the existing Scenario 2 lens scope. Demo 1 supplies the other browser coverage. The logs and native-resolution PNGs are external to Git. The evidence files use each viewport as a prefix and show the overhead fit, Scenario 1 restart, Fast Rhythm, candidate rings enabled and disabled, and unconfirmed and recovered outcomes. The builder thread records their locations.

The Step D walkthrough used the completed Rack 1 treatment as a sample, executed the resulting Rack 2 orders and reached the Year 4 card. Two supplementary unit suites reproduced failures on the dispatch base. Candidate cycling passed 74 and failed two obsolete cross-rack-loading expectations on both branches. Inspect Stand clarity passed its first assertion group and stopped at its existing Strong styling assertion on both branches.

The file fence, privacy check and `git diff --check` passed. The pinned assembly SHA-256 is `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Core.Tests, Phase1Save.Tests, selftest.sh, the full 2d-gate.sh, pack-trees.py and Unity were skipped as directed.

Independent review is published on `review/multi-2d-playtest-camera-rack1-recovery-20261214` (`REVIEW-HANDOFF.md`) with `INTEGRATION DECISION: APPROVED`. Integration into `integration/2d-sim` and dashboard synchronization remain separate authorised steps.
