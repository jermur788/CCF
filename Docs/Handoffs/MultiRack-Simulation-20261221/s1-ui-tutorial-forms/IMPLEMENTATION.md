# Stage 1 tutorial, Sitka forms and Habitat guidance

Implemented on the feature branch and ready for independent review. No integration or owner acceptance is claimed.

| Reference | Revision |
| --- | --- |
| Builder | Codex GPT-6.3 Astra, high effort, standard speed |
| Branch | `feat/multi-2d-s1-ui-tutorial-forms-encyclopedia-20261221` |
| Assigned integration base | `c9fc0c1228bea4c7cf71cd067bb0486d67628837` |
| Most recent canonical context change in base | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Form implementation | `29f5540b0dc20b128e77081418a87066641582c1` |
| UI and test head | `e1c8f8ccd4ef47de54a2077bc671a793dfa8c0d3` |
| Handoff | This file in the next documentation commit |
| Evidence | External archive `s1-ui-20261221/final`, including logs and screenshots by viewport and walk mode |

## Player path and implementation choices

1. Start guided Scenario 1. The existing competition search picks R1-99 on the fresh 246-tree stand. Click the highlighted tree or its example link. Read the Tree panel and retain it. The opening step leaves candidate overlays off.
2. Read R1-93, the unshielded first rival with coarse branching and a level crown. Tick it and add it to the draft. The key uses only the selected stem and its reported rivals. The existing linked-release check still permits another valid choice.
3. Turn on Habitat Candidates. The API actually returns **six** Rack 1 Habitat candidates after this release. For this one lesson the green halo and Tab list show the requested R1-122 example if present in the eligible list. The filter leaves engine data intact and the full list returns afterwards. Outside the lesson, the adapter also handles a genuine one-item list. Both directions reselect and centre the tree even after automatic selection. The original cycling module is outside the editing fence.
4. Read the two relevant icons or open **Stem Form & Habitat Icons**. The guide, Tree and competitor badges share SVG artwork and descriptions. Mark R1-122, switch to Crop Candidates and use Tab, C or right-click, 1–5 and Spacebar to finish four Rack 1 releases.
5. Review Rack 1. The live walk offers optional practice with one Crop and two rivals and zero new Habitat marks. Continue is available after returning or reviewing in Overhead. Neither route requires a new designation.
6. Open Extend with Rack 1 as the sample. Check the Crop proposals and inspect the green dashed R2-13 proposal. Its persistent fork differs from R1-122’s heavy side branches. Inspect centres the camera without switching the source or leaving preview. The target card reads each proposed ID’s reason and any unfilled count directly from the API. Other samples can produce other proposals. Apply stages removals for the combined Work Plan. Pruning, approval, execution, Year 4 review and later lessons retain their existing flow.

The map frame and inspection records carry the optional API form. Stand Inspection uses the stand’s asset records. Only a missing form uses the legacy designation and hash choice. The eight-form rebuild test compares trunk and crown matrices and bark and foliage colours before, during and after each designation. The observed fresh forms were CropInterior, Wolf, Wolf and Forked for R1-99, R1-93, R1-122 and R2-13 respectively.

## Verification

Run from the lab with the supplied read-only reference, Node 22, .NET 8 and external Playwright and Chromium. Set `NODE_PATH` to the external modules directory, `CHROME` to its browser and `EVIDENCE` to an external output directory.

```bash
sha256sum .p0ref/SitkaLab.Core.dll
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
node build/2d-gate/module-graph.mjs
node --test tests/{tutorial-stage1-ladder/ladder,walk-rack/flow-a,wave2b-wolf-tree-tags/field-tags,wave4-stage1-fixes/wave4}.test.mjs
node tests/candidate-cycling/candidate-cycling.test.mjs
node tests/encyclopedia/encyclopedia.test.mjs
node tests/view25d-sitka-variations/test-selection-golden.mjs
node tests/view25d-sitka-variations/test-forms-node.mjs
node tests/extend-treatment/test-extend-preview-rings.mjs
node tests/extend-treatment/extend-treatment-api.mjs
CCF_ANGLE=gl node tests/walk-rack/drive-flow-a.mjs "$EVIDENCE"
sha256sum .p0ref/SitkaLab.Core.dll
git diff --check c9fc0c1228bea4c7cf71cd067bb0486d67628837
git diff --name-only c9fc0c1228bea4c7cf71cd067bb0486d67628837
```

| Check | Result |
| --- | --- |
| Release and module graph | 0 warnings, 0 errors, 48 reachable modules, acyclic |
| Ladder, walk, badge and tutorial contracts | 34 passed |
| Candidate cycling and Encyclopedia | 81 and 30 passed |
| Legacy selection vectors and packed Sitka builds | 8 and 16 passed |
| Preview graphics and proposal copy | 21 passed |
| Treatment API | 92 passed, including 123 living trees per rack, fork selection and a blocked target with a shortfall of one |
| Headless Chromium | Browser and bridge modes at 1280×720 and 1920×1080 passed through combined plan review, with zero console, page, HTTP or WebGL errors |

The browser driver uses fresh scratch fixtures and ephemeral servers, checks the renderer’s live records, captures the six steps and guide, and verifies shutdown. The bridge run simulates the desktop message receiver against the real HTTP bridge. No Unity rendering was exercised. The walkthrough stops before approval. The API suite separately covers acceptance and execution. Only the targeted suites were run. The Windows Edge driver’s counts were updated but it was not run.

Changes are confined to the assigned UI modules and styles, JavaScript tests and this handoff. No C#, Unity assets, serialized data, saves, packages, launcher or coordination files changed. The pinned DLL remained `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. The coordinator owns the ledger and checkout cleanup. Independent review remains pending. Stop before merging.
