# Independent review — Scenario 2 screen picker and defaults

- Review gate: G2 acceptance and packet conformance.
- Review worktree branch: `review/multi-2d-scenario2-screen-picker-v1`.
- Base: `610d9296f3b1d4fa39750d4bd8776a3fe650557d`.
- Reviewed candidate: `1052da62be3230e27bbb99dd7eac3220ca2350c5` (implementation `18a425f338253d99220cb7950683514d239c191d`).
- Intended integration target: `integration/2d-sim`.
- The coordinator supplied read access to the task packet in the feature worktree. Its SHA-256 matched `484a63ba0908a49604e8a6b8c69c49b0d647454b542106c7a78f9598e78d6f0f`. The review applies to the candidate diff. The packet, routing ledger and coordinator evidence are outside that diff.

## Findings

1. **Blocking — Scenario 2 defaults carry over when the player starts another preset.** In [woodland.js](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js#L429), entering Scenario 2 writes directly to shared checkboxes. Leaving only clears `scenario2Applied`, while `submitNewWoodland` reads those same checkboxes for the next preset. I opened the dialog with economy, jay and deadwood off, selected Scenario 2, switched to Pure Sitka and clicked Create without editing a switch. The POST targeted `fm-064-pure-sitka-v1` with `economyEnabled:true`, `jayAcornDispersal:true` and `standingDeadwood:true`. A fresh open restores the normal settings. The same-open switch changes existing preset creation, which the packet's stop condition protects. Preserve the settings for other choices when leaving Scenario 2 and cover a switched-away create.
2. **Blocking — Nearby oak remains enabled.** Required behaviour 2 calls for Nearby oak to be unchecked and disabled. The candidate sets `checked=false`, then `renderCustomVisibility` sets `disabled=!jay` ([woodland.js](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js#L199)). With jay on, I observed `checked=false disabled=false`. The builder result accurately discloses the existing jay logic. The packet's requirement to disable this control while jay defaults on needs a Scenario 2 rule or an explicit coordinator clarification. T1 checks only the unchecked value.
3. **Blocking — A refusal for the previous choice can disable Scenario 2 Create.** The field handler waits 150 ms before the Scenario 2 branch increments `previewSeq` ([woodland.js](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js#L389)). In a controlled test, I resolved an earlier preview with a refusal after selecting Scenario 2 and before firing its timer. The box displayed `Refused by Core (StaleProbe)` with `createDisabled=true`. The timer replaced it with the static preview and re-enabled Create. In the reverse order, a reply after the static box rendered was ignored. The selection needs to invalidate the previous request immediately so a refusal for another preset cannot affect the card.
4. **Blocking — The edge harness can hang on its shutdown failure path.** [The harness](../../../../Tools/MultiRackSitkaP1Lab/tests/woodland-picker/run-scenario2-picker-edge.sh#L115) records a Z01 failure if the server still runs after 15 seconds, then calls unbounded `wait` on that same PID. Its EXIT trap contains the force-stop fallback, but the shell cannot reach it while still waiting. The normal run shut down cleanly. The failure path needs to reach cleanup and return nonzero when the child stays alive.
5. **Non-blocking — Several test assertions add no independent coverage.** T1's fake `querySelector` delegates to the same `radios().find` as the preceding check. The individual null and missing-`siteMoisture` assertions repeat fields already fixed by deep equality. T1 uses a synchronous timer and an unexpected-request throw for the ordinary preview, so it cannot exercise delayed preview ordering. Its switch-away sequence returns to Scenario 2 before creating anything. The first Nearby oak check starts unchecked, and never tests `disabled`. The release-blocking behaviour gaps are recorded above.

## Review brief questions

1. **Fence.** `git diff --name-status 610d9296...1052da62` yielded:

   ```text
   A	Docs/Handoffs/MultiRack-Simulation-20261204/scenario2-screen-picker/BUILDER-RESULT.md
   M	Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js
   A	Tools/MultiRackSitkaP1Lab/tests/woodland-picker/run-scenario2-picker-edge.sh
   A	Tools/MultiRackSitkaP1Lab/tests/woodland-picker/scenario2-picker.test.mjs
   ```

   All four paths are permitted. The diff leaves Core, the nine anchors, `view25d`, Unity assets/settings and Docs/Project untouched. It adds no UI module, route, project entry or metadata file. `git diff --check` exited 0. I preserved the pre-existing untracked `REVIEW-BRIEF.md`.

2. **Zero maths.** The area, dimensions, rack count, shares and site split are packet-supplied display strings. Scenario 2 adds no forestry calculation, recipe, geometry or seed. The 0.25 background browse value is in the existing engine preset. The static preview sends no request. Create sends explicit nulls for `recipe` and `builder`, as required by behaviour 4, and omits `siteMoisture`. The T1 bullet saying “no recipe, no builder” is consistent if read as no recipe or builder object.

3. **Defaults.** The five checked values match, edits survive field changes while the card stays selected, and reselecting it reapplies its defaults. `populateOptionsUi` restores the default choice, session economy setting and ordinary switches. The site select is locked with the specified split and the create body omits its value. Findings 1 and 2 cover same-open isolation and Nearby oak.

4. **Preview.** The static box shows the exact title and description, a one-line engine note, and the existing full `FOREST_MAKER_DISCLOSURE` constant. It makes no claim to have generated a server preview. Once rendered, the sequence check rejects earlier replies. Finding 3 covers the interval before rendering.

5. **Create.** The production-module POST deep-equals the expected preset, fence, switches and false confirm flag for no unsaved progress. The server accepted the equivalent body with its live fence, returning 3 racks. The mocked success drove both overview and lane reads through the unchanged shared frame path, closed the dialog and announced success. A mocked 409 showed the refusal and retained the last good view, with no success announcement or follow-up.

6. **Tests.** T1 imports the production `woodland.js` and `store.js`, uses the production API code and captures the serialized fetch body. Its exact payload, lane-read and refusal expectations exercise observable behavior. T2 checks the served asset and sends a separately written equivalent payload to the real Release process. The executed normal path left no process, scratch directory or tracked change. The script's ephemeral port and session identity vary by design. The checks do not depend on specific values for those. Findings 4 and 5 describe the shutdown and coverage gaps.

7. **Builder claims.** The file list, copy, successful gate outputs, payload settings, response keys, rack IDs, experiment ID, tree counts and normal shutdown all matched the independent runs. The builder's report identifies the enabled Nearby oak control and the absence of browser and unsaved-confirmation evidence. Its site-lock, reopen and stale-sequence descriptions hold for the cases they describe. Those descriptions leave the same-open leak and pre-render refusal interval uncovered.

## Independent gates

Commands ran from `Tools/MultiRackSitkaP1Lab` in the review worktree with `DOTNET_ROOT=/home/jer/.dotnet` and both `/home/jer/.dotnet` and `/home/jer/.local/share/vite-plus/bin` on PATH. The pre-seeded DLL matched SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (`SitkaLab.Core.dll: OK`). Each command exited 0.

### 1. Release build — PASS

`dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers`

```text
Build succeeded.
    0 Warning(s)
    0 Error(s)
```

### 2. Module graph — PASS

`node build/2d-gate/module-graph.mjs`

```text
MODULE-GRAPH PASS: 31 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/geometry.js, map/view25d/adapter.js, store.js, dom.js, api.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, tutorial/checks.js, tutorial/persistence.js, tutorial/runner.js, main.js]
```

### 3. Picker module — PASS

`node tests/woodland-picker/scenario2-picker.test.mjs`

```text
PASS A1 the picker lists the four server presets, the two built-ins and Custom in their original order
PASS A1 the Scenario 2 radio carries the exact title and description
PASS A2 selecting the card sets the five switch values and locks the site
PASS A3 the preview is static: no preview request, no "Requesting server preview", Create enabled
PASS A2 a switch the player turns off stays off (defaults apply on selection change only)
  POST body: {"fence":{"sessionId":"s-1","source":{"ecologicalYear":0,"annualRevision":0,"workRevision":0},"planStateRevision":1},"choice":"preset","presetId":"working-mixed-forest-v1","recipe":null,"builder":null,"economyEnabled":true,"confirmDiscardUnsaved":false,"jayAcornDispersal":true,"nearbyOakWoodland":false,"stormModel":0,"standingDeadwood":true}
PASS A3 onWoodlandCreate posts exactly one preset body with no recipe, builder or siteMoisture
PASS A3 a 3-area success takes the 3+-area frame route and shows 3 racks
PASS A5 refusal for this card shows the notice and does not announce a new woodland
PASS A6 re-opening resets the defaults and leaves no Scenario 2 state behind
SCENARIO2-PICKER-SUMMARY checks=9 failed=0
```

### 4. Server create edge — PASS

`bash tests/woodland-picker/run-scenario2-picker-edge.sh`

```text
PASS S01 server up on ephemeral loopback port 42899 (pid 2109667)
PASS F01 GET api/multi/view answers 200
PASS W01 the served multi/dialogs/woodland.js answers 200
PASS W02 served module contains the preset id
PASS W03 served module contains the exact title
PASS W04 served module contains the exact description
create status: 200
PASS C01 POST api/multi/woodland/new answers 200
top-level keys: ecology, economy, economyEnabled, experimentBadge, hasUnsavedProgress, historyTruncated, labels, payloadBudgetExceeded, projectionCompacted, recipe, refusal, reviewPreview, scenes, stage4, stage4Compacted, totalRecordedYears, view
view.areas ids: ["MA-A", "MA-B", "MA-C"]
view.experiment.experimentId: mad-fm-working-mixed-forest-v1
trees per rack: [240, 240, 240]
PASS C02 reply facts: 3 racks MA-A..MA-C, experiment mad-fm-working-mixed-forest-v1, non-empty trees per rack
PASS Z01 the process ended after SIGINT
PASS Z02 exit status 0 (got 0)
PASS Z03 tracked tree unchanged (git status of Tools/MultiRackSitkaP1Lab identical before and after)
PASS Z04 scratch directory removed
PASS Z05 no leftover server process for this scratch dir
SCENARIO2-PICKER-EDGE PASS
```

## Supplemental verification and residual risk

I ran an in-memory probe using the test's DOM stand-in and the production modules. I controlled preview reply order and the timer, observed the shared switch POST after changing presets, and checked the Nearby oak control. The probe wrote no files. The card's rendered appearance, real keyboard and focus behavior, and the unsaved-progress confirmation for this card were unverified. The Core/Corridors suites, 2.5D suites, `selftest.sh`, full `build/2d-gate.sh` and Unity were **NOT TESTED — excluded by packet**.

INTEGRATION DECISION: NEEDS CHANGES
