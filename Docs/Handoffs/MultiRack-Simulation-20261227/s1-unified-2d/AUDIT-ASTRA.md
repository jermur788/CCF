# AUDIT-ASTRA.md

## Phase 1A — Independent Scenario 1 tutorial audit

**Verdict — Changes required before implementation and integrated playtesting.**

The existing tutorial contains useful forestry explanations, a working first-walk sequence, editable draft marks, a usable Woodland Map and much of the required comparison machinery. Its main problem is that the two views teach different versions of the same lesson.

The strongest individual experience is the opening 3D walk. The weakest transitions are the return to the Woodland Map, the second-half completion rules, the compulsory second thinning and the transition from regeneration into independent management.

The recommended revision is one continuous four-stage tutorial. The player learns to observe a tree, make a decision, see its consequences and gradually take responsibility for the woodland. The two views share those decisions. Neither view should make the player repeat a completed lesson.

---

## 1. Scope and evidence

### 1.1 Reviewed revisions

| Source | Verified Git commit |
|---|---|
| 2D integration branch | `6e384710b52ad6c2fbfb4bd8a9439b51290304a3` |
| 2D project context | `3049c4cbc3661005c29057d7b54c136ed4a8d854` |
| 3D approved tablet feature | `7f4ba6da4e75179eeb675ddecd1739698b107ebd` |
| 3D project context | `6e265fd22071f04aefbdf4fe0df4e9a2a7f2b18e` |

All four commit objects were available. The supplied 2D integration reference resolved to the specified commit.

The review used the pinned Git objects, including the project instructions, decision log, milestone, game brief, implementation overview and relevant research and coordination guidance.

The unrelated coordination checkout had three modified and six untracked entries. All were preserved.

### 1.2 Source shorthand

The following abbreviations apply throughout this report. Line references refer to the respective pinned implementation commits.

| Abbreviation | Repository-relative directory |
|---|---|
| `MAP/` | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/` |
| `TUT/` | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/` |
| `LAB/` | `Tools/MultiRackSitkaP1Lab/` |
| `3D/` | `Assets/ForestPrototype/Bridge/` |
| `UI3D/` | `Assets/ForestPrototype/UI/` |
| `LAUNCH/` | `Tools/CcfUnifiedLauncher/Core/` |

### 1.3 Evidence boundary

This is a read-only source audit. No files, branches, saves or project settings were changed. No Unity session, browser session, server, build or automated test was started.

**Verified** means supported by the reviewed source.

**Proposed** means a recommended change to presentation, teaching sequence, interaction or tutorial progress handling.

**Requires playtesting** means source inspection cannot establish the visual result, comfort, discoverability or integrated behaviour.

The proposed spacing guidance follows the supplied tutorial brief. It is gameplay guidance for this scenario. This report introduces no new ecological equations, growth rules, candidate scores or competition calculations.

---

## 2. Executive findings

### P0 — Resolve before the two implementations diverge

| Finding | Consequence | Required resolution |
|---|---|---|
| Five live Scenario 1 stages remain registered. | The menu, completion status, replay and unlocking still follow the old 50-year course. | Register four stages and migrate completed and partial progress deliberately. |
| The briefing names a compulsory rival, while the map and 3D guide use different selection rules. | The player receives conflicting answers about which tree to remove. | Keep R1-99 and R1-122 as teaching examples. Allow player judgement among eligible rivals. |
| The 3D second-half guide and map completion checks disagree. | A walk can appear unfinished in 3D and immediately pass on return. | Agree on a shared meaning of finishing a half, including choosing to leave space alone. |
| Stage 2 requires removals even when the lesson says to leave an uncrowded tree alone. | The tutorial rewards unnecessary work. | Replace fixed removal quotas with an explicit review decision supporting zero, one or two rivals. |
| Later guided walks have no dedicated cross-view teaching identity. | The intended Stage 2–4 walks will receive generic guidance or the wrong first-thinning guide. | Use the existing objective contract with agreed identifiers, correct walk modes and explicit Unity dispatch. |
| Rack 2's post-thinning walk depends on a local Unity restriction. | The server can still register a marking walk when the intended experience is look-only. | Request and enforce an observe-only walk at registration. |
| The existing approval control has been described incorrectly. | Players could queue pruning while believing they had approved Crop Trees. | Teach the real batch-pruning action separately from Work Plan approval. |

### P1 — Required for coherent teaching

- Remove the duplicate map welcome, temporary return labels and compulsory mark-checking card.
- Put the actual map marks in view immediately after a walk.
- Make the first-thinning and mature spacing guidance consistent everywhere.
- Replace the persistent floor display with one context-sensitive competitor display.
- Make F the advertised Field Lens key.
- Keep the tutorial readable beside the Inspector.
- Resolve Field Tablet movement, expansion and Escape conflicts.
- Teach Tab and competitor selection in the order the player needs them.
- Move the first meaningful Then vs. Now comparison into Stage 2.
- Replace the forced later thinning and oak sequence with establishment review and an independent management cycle.
- Preserve progress across interrupted walks, older lesson records and loaded woodlands.

### P2 — Polish after the teaching and completion rules agree

- Shorten repeated explanations.
- Remove obsolete chapter references, examples and selectors.
- Use the same names for the woodland, views, actions and stages.
- Make optional explanations consistent across both experiences.
- Check every remaining keyboard hint, introductory image and status message against the resulting build.

---

## 3. Complete inventory of the existing Scenario 1

### 3.1 Entry, menu and introduction

**Verified sources**

- `MAP/intro/intro.js:1–19`
- `MAP/multi.html:1900–1943`
- `MAP/main.js:1908–1964,5107–5112`
- `TUT/curriculum.js:11–104,208–210,259–290`
- `TUT/runner.js:1260–1384,2072–2264`

There are two general introductory pages and a separate Scenario 1 briefing.

The general introduction already establishes several useful ideas. Trees stay standing across the woodland, the player makes repeated selective decisions and marking precedes execution.

The Scenario 1 briefing then reveals the intended answer too early. It tells the player to choose R1-99, remove R1-93 and protect R1-122. It also presents successful establishment of both oak and beech as the destination.

The first named Crop Tree and Habitat Tree are appropriate teaching anchors. The named removal defeats the later invitation to compare competitors.

The current entry routes differ. Beginning or successfully restarting the scenario can initiate the opening walk. Continuing existing progress or opening a lesson through Learn follows different paths. An untouched starter, a loaded woodland and a new session must remain distinguishable.

The map also has an additional welcome mechanism outside the registered lesson steps. It can appear after the walk and before the player sees the useful consequence of their decisions.

**Recommendation**

Retain a short scenario briefing and one gentle 3D introduction. Make the first map card the visible result of the walk. Remove the intervening congratulation or orientation sequence.

Use one scenario title throughout.

**Scenario 1 — Transforming a Sitka Plantation**

The introductory artwork referenced by the live introduction uses `MAP/intro/art/`. The PNG family under `TUT/assets/intro/` should be treated as a separate legacy asset family until its remaining uses are checked. No visual comparison of the binary artwork was performed.

### 3.2 Registered lessons and steps

The live registry contains **44 Scenario 1 steps across five stages**.

| Existing stage | Lesson ID | Registered steps |
|---|---|---:|
| 1 | `01-reading-releasing` | 17 |
| 2 | `s1-02-second-thinning` | 5 |
| 3 | `02-bringing-on-next-generation` | 8 |
| 4 | `s1-04-expanding-light` | 8 |
| 5 | `s1-05-fifty-year-woodland` | 6 |

The fifth stage is reachable. It is also the current final completion record.

### 3.3 Stage 1 — Existing 17 steps

Source: `TUT/lessons/01-reading-releasing.js:112–450`.

| Existing step | Actual behaviour and critique | Proposed disposition |
|---|---|---|
| `look-around` | Read card establishing navigation and an opening baseline. It delays the result of the walk. | Merge movement help into the first relevant map interaction. Preserve the baseline independently. |
| `overhead-view` | Read card introducing Overhead. Useful, but unnecessary as a separate lesson before seeing marks. | Incorporate into the return card. |
| `stand-metrics` | Read card explaining average diameter and basal area before the player has a meaningful comparison. | Defer detailed interpretation to the first review. |
| `check-marks` | Explicit mark-checking interaction followed by Continue. Creates temporary named labels even though permanent marks and a return receipt already exist. | Remove the step, temporary labels and associated tutorial-only presentation. |
| `crop` | Accepts a new Rack 1 Crop Tree relative to the stored baseline. Can pass from a completed walk. | Retain as recovery for incomplete opening work. Capture the actual teaching tree. |
| `mark` | Checks for a linked Rack 1 release. Wording directs the player towards the strongest numbered rival. | Accept an eligible player-selected rival. Explain the ranking without prescribing the answer. |
| `habitat` | Requires the named starter Habitat Tree R1-122. | Keep the named example on the intended starter. Avoid repeating a completed designation. |
| `rack1-framework` | Explicit first-half completion. Can be confirmed without adding another Crop Tree. | Keep this judgement-based finish. Improve the visible half boundary and candidate cycling. |
| `walk-mark` | Opens the second half after a walk or map fallback. Some successful returns advance after any new second-half mark. | Replace automatic mark-count completion with an explicit second-half review decision. |
| `overhead-scan` | Read card asking for a second overhead scan. | Merge into second-half return and whole-rack review. |
| `draft-review` | Requires the Work Plan overlay. Its Rack 2 transition wording implies navigation that its control does not consistently perform. | Show the ordinary Work Plan, then teach the ordinary Rack 2 selection controls. |
| `rack2-habitat` | Passes after any Rack 2 Habitat Tree. Additional choices remain possible, but the lesson moves on immediately. | Let the player finish choosing Habitat Trees before continuing. |
| `rack2-thinning` | Accepts queued, approved or executed Rack 2 removal work. Can pass without using Extend Treatment. Includes conditional inspection instructions. | Teach Extend Treatment directly, preserve manual adjustment and remove the tutorial-specific inspection requirement. |
| `thinning-execute` | Requires executed Rack 2 removal evidence and an empty-plan check. Does not establish that both racks were reviewed together. | Check the relevant recorded execution and every outstanding order category. |
| `rack2-walk` | Optional read card. Includes an extra Rack 2 navigation control. Allows Continue without a walk. | Give the walk a dedicated look-only objective and an equivalent map fallback. |
| `advance1` | Requires Year 4 or later. | Keep, with the actual previewed review year and no outstanding work. |
| `growthResponse` | Long Review Snapshot explanation. Treats basal-area recovery too confidently as evidence of crown closure. | Keep a short handoff to Stage 2. Teach individual crown response through the actual comparison readings. |

### 3.4 Stage 2 — Existing five steps

Source: `TUT/lessons/01-reading-releasing.js:461–557`, `TUT/checks.js:305,339–375`.

| Existing step | Actual behaviour and critique | Proposed disposition |
|---|---|---|
| `review` | Read card reviewing the framework. Can redirect players towards creating a Crop Tree when no retained example is found. | Begin with the Rack 1 follow-up walk. Review the existing decisions first. |
| `competitors` | Requires a competition report for a retained tree. | Retain as meaningful evidence when available. Allow the corresponding map inspection as fallback. |
| `wave2` | Requires at least one Crop Tree and two distinct removal IDs since the review baseline. The removals need not establish the intended individual release decisions. | Retire the quota. Accept a deliberate review with zero, one or two selected competitors per inspected tree. |
| `execute` | Requires an executed fell and an empty-plan result. | Execute only when the player chose work. Support a genuine no-work decision. |
| `advance2` | Requires Year 8. Mentions extending Rack 1 work after the execution card. | Move Extend Treatment and the whole-stand scan before approval and execution. |

The intended central experience of Stage 2 is currently absent. There is no dedicated 3D follow-up, no guided comparison of stumps and expanded crowns, and no active Stage 2 Then vs. Now connection.

### 3.5 Stage 3 — Existing eight steps

Source: `TUT/lessons/02-next-generation.js:51–168`, `TUT/checks.js:34–44,143–243`.

| Existing step | Actual behaviour and critique | Proposed disposition |
|---|---|---|
| `compare1` | Opens with a reading exercise in History. Copy assumes two thinnings and introduces further work prematurely. | Move the first individual-tree comparison into Stage 2. Start Stage 3 on the woodland floor. |
| `regen-lens` | Introduces the Regeneration lens. | Keep after the 3D gap walk. |
| `inspect-gap` | Introduces many numerical readings at once. | Teach light first, then competing vegetation and browsing where relevant. |
| `choose-planting` | Instructs the player to choose beech and add a shelter. The check accepts queued or approved oak or beech. | Teach both available species as choices. Explicitly teach the shelter option. |
| `review-plant-plan` | Uses execution evidence, planting-order clearance and new living broadleaf evidence, with work-log recovery. Shelter selection is not established by this check. | Confirm the actual operation, including shelter status where the existing data supports it. |
| `advance-regen` | Requires at least Year 12 and a review interval relative to the step baseline. | Preserve a meaningful establishment interval based on the actual planting/review state. |
| `inspect-young-trees` | Read card assumes visible young trees, then also asks for a future release assessment. | Concentrate on establishment, survival, browsing and available light. Include unsuccessful outcomes. |
| `chapter2-complete` | Legacy chapter naming and transition towards a subsequent oak exercise. | Replace with the Stage 4 independence handoff. |

The default species and unchecked shelter option in `MAP/multi.html:844–864` make the current mismatch particularly easy to encounter.

### 3.6 Existing Stage 4 — Eight steps

Source: `TUT/lessons/02-next-generation.js:172–281`.

| Existing step | Actual behaviour and critique | Proposed disposition |
|---|---|---|
| `cycle-rhythm` | Introduces repeated reviews. | Keep the idea as the new independent management cycle. |
| `wave3` | Requires another executed removal. | Retire the compulsory removal. |
| `plant-oak` | Requires queued or newly planted oak. | Move oak into the Stage 3 species choice. |
| `execute-oak` | Requires new living oak evidence. | Remove the species-specific progression gate. |
| `advance1` | Requires Year 16. | Replace with the next actual review for the independent cycle. |
| `quiet-review` | Finally accepts a no-work review, after compulsory earlier work. | Make this a first-class decision at the start of the independent cycle. |
| `advance2` | Requires Year 20. | Retire the fixed-year requirement. |
| `finalReview` | Requires Year 24. | Replace with an actual review of the player's independent decision. |

### 3.7 Existing Stage 5 — Six live legacy steps

Source: `TUT/lessons/02-next-generation.js:285–366`.

| Existing step | Actual behaviour and critique | Proposed disposition |
|---|---|---|
| `long-view` | Introduces multiple-cycle time skips. | Keep as optional free-play help when the controls are available. |
| `advance1` | Requires Year 36. | Remove from mandatory progression. |
| `understorey` | Reviews planted and natural regeneration, age and shelter expiry. | Retain the useful observations in Stages 3 and 4. |
| `finalReview` | Requires Year 50. | Retire the compulsory Year 50 destination. |
| `historyOpen` | Requires the History drawer to be open. | Reuse the real History interaction in Stage 4. |
| `compare-0-50` | Final comparison and completion. | Replace with a comparison between the starting woodland and the actual current woodland, followed by a closing walk. |

The proposed four-stage course ends after a meaningful independent cycle and closing review. Continuing to Year 50 remains a valid free-play activity. This is a recommended interpretation of the supplied four-stage brief.

### 3.8 Parked and adjacent lessons

`TUT/lessons/03-timber-habitat.js` contains an older exported lesson that is absent from the current `LESSONS` registry.

Its seven steps are `stand-economics`, `three-destinations`, `habitat-and-deadwood`, `propose-release`, `review-quote`, `execute-plan` and `advance-and-review`.

These are dormant as a Scenario 1 progression path. The file also provides three separately registered Scenario 2 lessons. Preserve those exports.

`TUT/lessons/04-whole-woodland.js` supplies the Scenario 3 outline.

`TUT/lessons/controls.js` is the separate controls introduction with six steps. These are `select-rack`, `lenses-tools`, `crop-and-competitors`, `review-approve`, `execute` and `advance-history`.

Its alternative competitor guidance should be checked for consistency whenever this lesson is offered beside Scenario 1. Keep its separate completion records.

---

## 4. Detailed cross-view findings

### 4.1 Opening examples and the missing shared teaching rule

**Verified sources**

- `3D/RackFirstWalk.cs:65–174`
- `3D/RackCoach.cs:57–170`
- `TUT/runner.js:334–344,593–617,911–983`
- `TUT/checks.js:274–296,517–565,575–631`

Unity has named starter examples for R1-99, R1-93 and R1-122.

Before the first Crop Tree has a live competition report, the first-walk code can already present R1-93 as its taught rival. Once the report exists, it uses eligible ranked upper-canopy competitors.

The map has a separate example-selection process. Its local example selection includes a diameter comparison and further ranking logic. The resulting teaching example can differ from Unity's example.

The 3D first-walk progress calculation also counts Crop Trees with a linked pending competitor across the rack. Its two independent examples are inferred from the number of released Crop Trees beyond the first. It does not independently establish that the player inspected and made two distinct decisions in the intended first half.

**Proposal**

1. Use R1-99 and R1-122 consistently on the intended starter.
2. Wait for the real competition report before identifying competitors.
3. Present eligible rivals as alternatives.
4. Keep R1-93 available when the current report supports it.
5. Track the first example and two distinct practice choices separately from the total number of pending removals.
6. Treat a shared rival honestly. One removal can affect more than one selected tree.
7. Keep practice choices in the intended half of Rack 1.
8. When a named example is unavailable on an older woodland, explain the situation and continue with an appropriate available example or review.

The two practice choices are a learning exercise. They should never become a reason to clear a reasonable existing Crop Tree or propose an unrelated removal.

### 4.2 Every Unity guide state

**Verified sources**

- `3D/RackHudState.cs:109–177`
- `3D/RackCoach.cs:57–170,204–342,358–400`
- `3D/RackStand.cs:119–142,780–822,940–972,1060–1083`
- `UI3D/StandaloneSessionMenu.Welcome.cs:10–56`

The current `RackStep` enum has 21 states.

| State or group | Present reachability | Audit |
|---|---|---|
| `FirstInspect` | Opening walk with an available starter example | Good place to teach looking and the Inspector. Remove the premature rival answer. |
| `FirstCrop` | Opening example inspected or otherwise recognised | Keep the paint demonstration. Remove reliance on persistent ground circles. |
| `FirstRival` | An opening Crop Tree needs a linked competitor | Wait for rankings and allow judgement. |
| `HabitatInspect` | First release recorded, named habitat example still needed | Keep the white focus cue and short explanation. |
| `HabitatMark` | Habitat example inspected | Teach protection and avoid repeating the marking exercise on the map. |
| `OwnCrop` | Independent practice remains | Replace L with F and use subtle eligible suggestions. |
| `OwnRival` | Practice tree currently needs a linked competitor | Keep guidance local to the selected tree. |
| `Tablet` | Normal second-half orientation or an outstanding tablet lesson | Teach the second half, movement and lowering the tablet. |
| `TabletInspect` | Tablet raised during the orientation request | Current orientation requires a deliberate tree selection inside the section. Avoid treating automatic nearest-tree selection as player intent. |
| `HalfCrop` | Second-half guidance | Stop urging the player through every remaining candidate. |
| `HalfRival` | A new second-half Crop Tree has an outstanding release | Explain the choice and support keeping an uncrowded tree. |
| `HalfFix` | Earlier unpaired trees, missing protection or other report issues | Distinguish genuine conflicts from optional work. |
| `HalfHabitat` | Optional additional second-half Habitat Tree suggestion | Preserve as optional. Keep the principal Rack 2 habitat lesson for Act 4. |
| `Review` | Shared first-walk, second-half and generic completion state | Give each objective its own summary and return expectations. |
| `Explore` | Generic observe-only walk before movement and looking | Suitable for free observation. Replace with dedicated later-stage observation prompts. |
| `Inspect` | Generic observe-only walk after movement and looking | Generates the unwanted generic inspection interruption. |
| `Return` | Generic observation after an inspection | Reuse the return action without forcing an unrelated inspection. |
| `Crop` | Generic count-based marking or opening fallback | Keep as fallback only. |
| `Competitors` | Generic count-based marking | Keep outside the new dedicated guided objectives. |
| `Habitat` | Generic count-based marking or missing opening example | Keep as a fallback with accurate wording. |
| `Free` | Marking walk without tutorial targets or a dedicated guide | Preserve for free play. |

The exact words “Inspect the trunk” were not established as a live dedicated Scenario 1 card in these sources. The generic `Inspect` state currently tells the player to inspect a tree. Removing a single string would leave the underlying interruption in place.

### 4.3 The second-half completion contradiction

**Verified sources**

- `3D/RackHalf.cs:108–176`
- `3D/RackHudState.cs:129–177`
- `TUT/checks.js:425–446,568–595`
- `TUT/runner.js:1420–1510`
- `MAP/candidate-cycling.js:276–310`

The map divides Rack 1 at 20 metres. The first half is `z >= 20` and the second is `z < 20`.

Unity's second-half readiness considers the existing first-half framework, new second-half Crop Trees, linked fresh removals, earlier unpaired Crop Trees, dead Crop Trees, R1-122 and plan approval.

Unity can continue prompting through remaining candidates after its main readiness condition passes. Tablet orientation is also incorporated into the guide.

The map can advance a successful returned walk after any new second-half mark. That can include a single habitat designation or pending removal. Its explicit map completion can accept no additional marks.

There is also a candidate-cycling fallback that can reintroduce candidates from outside the active half when the second half is exhausted.

**Proposal**

The map owns the transition to the next act. Unity supplies the independent field experience and a clear return suggestion.

After return, display the whole Rack 1 draft and offer one explicit decision.

> I’ve finished Rack 1.

Return alone should not assert that every intended activity happened. A deliberate finish should accept an otherwise valid framework even when the player decided that no further work was appropriate.

Genuine unresolved conflicts remain visible. Suggested candidates remaining on the map are never a completion requirement.

### 4.4 Candidate, ring and focus behaviour

**Verified sources**

- `3D/RackRelease.cs:12–93`
- `3D/RackRingPlan.cs:55–101`
- `3D/RackStand.cs:256–412`
- `3D/RackSpacing.cs:6–42`
- `3D/RackRings.cs:77–86`
- `3D/RackCompetitors.cs:49`
- `3D/RackPaintMarks.cs:294,628`

Current code has several competing sources of visual emphasis. They include persistent Crop Tree ground rings, competitor previews, field suggestions, distancing and dimming of previously available candidates, and the teaching spotlight.

The existing competitor-list reach and spray reach serve different purposes. Neither currently establishes the requested single-tree, approximately 4–5 metre teaching focus.

**Proposed 3D visual contract**

| Situation | Display |
|---|---|
| Field Lens off | Ordinary woodland floor, trunk paint and the minimum current teaching cue. |
| Field Lens on | Subtle amber suggestions for current eligible Crop Candidates where the existing assessment supports them. |
| Looking approximately towards a nearby marked Crop Tree | Competitor rings for that one Crop Tree. |
| Deliberately selecting the Crop Tree | Preserve that focus while the player circles and looks up. |
| Aiming at one of its rivals | Preserve the current Crop Tree's context so the player can compare and mark safely. |
| Deliberately focusing another Crop Tree or moving away | Clear or transfer the focus and its rings. |
| Rankings pending | Short loading feedback. No guessed rival. |
| Rankings empty | Explain that no ranked rival is available. |
| Candidate withdrawn | Remove the suggestion. Avoid leaving a floor of dim rejected candidates. |
| Look-only walk | Suppress marking instructions and unnecessary competitor overlays. |

Use the existing field and competition data. No independent ecological gap classifier is established by the reviewed sources. The presentation can suppress irrelevant suggestions and use the existing candidate assessment. Any stronger claim about identifying biologically suitable gaps needs existing authoritative data.

**White-ring clarification**

R1-122 has a white ground focus cue. The current Habitat Tree paint is described and rendered as a white triangle. Crop Tree paint uses a blue trunk ring.

For this brief, retain the white focus ring around R1-122 and call it a white ring during the approach. Describe the resulting mark as white habitat paint. If the intended permanent habitat paint is also a ring, update the paint renderer, HUD, tablet legend and welcome illustration together.

Remove persistent blue **ground** rings while retaining readable Crop Tree trunk paint.

### 4.5 Controls and competing input contexts

**Verified sources**

- `UI3D/StandaloneSessionMenu.Bridge.cs:94–156,211–232`
- `3D/RackWalkHud.cs:226–295,386–449`
- `3D/RackTablet.cs:115,305–353,381–418,456`
- `MAP/store.js:354–378,408–432`
- `MAP/main.js:1299–1327,3672,4183–4200`
- `MAP/candidate-cycling.js:276–310`

| Control | Existing conflict | Proposed contract |
|---|---|---|
| F / L in 3D | The guide and HUD advertise L. | Advertise F everywhere. L may remain an undocumented compatibility shortcut. |
| E in 3D | The Inspector can displace the tutorial. | Keep a compact current instruction visible alongside the Inspector. |
| T in 3D | Raises and lowers the tablet. Other controls can change meaning while raised. | T raises or lowers the Field Tablet. |
| WASD in 3D | Tablet interactions can redirect movement towards map panning. | Keep WASD for walking with the tablet raised. Use deliberate tablet interaction for map movement. |
| Tablet expansion | Selection and automatic focus can compete with expanding the map. | Allow expansion when no explicit selection interaction is underway. Retain the existing size control where appropriate. |
| Esc in 3D | Can reach pause while the tablet is raised. | Lower the tablet first. Close the Inspector or competitor list next. Pause only after the active surface has closed. |
| Tab in 3D | Currently participates in cursor behaviour. | Preserve an accessible cursor operation. Do not copy the map shortcut into 3D without resolving this conflict. |
| Tab on the map | Candidate overlays and marked-tree cycling require manual mode switching. | Visit unmarked candidates in the active scope, then marked Crop Trees. Announce the transition. |
| Shift+Tab on the map | Reverse traversal needs the same scope as forward traversal. | Reverse the same ordered collection. Preserve ordinary keyboard access inside dialogs and unrelated controls. |
| 1–5 on the map | Selects numbered competitors. | Toggle the matching eligible rival in the current report. Never commit removal directly. |
| Spacebar on the map | Meaning changes with focus. | Add only explicitly selected eligible rivals belonging to the current Crop Tree. With no valid selection, explain what to select. |
| C/H/X in 3D | These equip paint. The current tool can change automatically after retaining a Crop Tree. | Always show the equipped tool. Check its current state before telling the player to press X again. |
| C/H on the map | These can toggle designations. | Explain the selected tree and resulting action. Avoid accidentally clearing completed teaching examples. |
| Q/E on the map | Changes rack. | Teach in map-specific copy only. |
| T on the map | Opens Overhead. | Teach as an overhead control only while on the Woodland Map. |

A selected checkbox must retain its normal Spacebar behaviour. Text entry, modal dialogs, ordinary focus navigation and overlay accessibility must remain usable.

If numbered competitor selection is later added to 3D, it needs a separate explicit selection design. A keyboard number or Spacebar must never spray an unseen tree.

### 4.6 Work Plan, Extend Treatment and approval

**Verified sources**

- `MAP/panels/work-plan.js:222–300,610–615,784–790,848–865,1007,1449–1505`
- `MAP/commands.js:1016,1158–1175,1444–1478`
- `MAP/multi.html:1200–1206`
- `TUT/runner.js:1517–1547`
- `TUT/checks.js:603–631,674–678`

The Extend Treatment workflow has real branches for an incorrect source, unchecked target, insufficient sample, no suggested removals, edited approval and withdrawn orders.

There is also a tutorial-specific requirement to inspect R2-13 when that individual appears in the proposed extension. It can disappear under legitimate alternative choices. Remove this tutorial-only restriction and the related instruction. Keep ordinary inspection available.

The existing lesson can demand a Rack 2 removal even after the player deliberately removes it from the plan. That creates a reason to make unwanted work.

**Approval terminology**

There is no verified command called **Approve all eligible Crop Trees**.

There is a real command called **Prune All Eligible Crop Trees**. It uses the engine's eligibility result and queues pruning orders. It is conditional on the woodland's available model state and eligible trees.

The teaching copy should say:

> If you want to approve pruning for all eligible Crop Trees, choose Prune All Eligible Crop Trees. Review the added orders before you approve the Work Plan.

This is optional. Its availability must be checked before the tutorial refers to it.

Work Plan approval covers the submitted plan. Execute carries out the approved work immediately. Edit plan returns work to the editable draft. Cancellation can discard proposed work and must be described accurately.

The existing tutorial's empty-plan check is insufficient as a general outstanding-work check. Include planting, shelter and other supported operations when checking whether advancing is appropriate.

### 4.7 Then vs. Now and History

**Verified sources**

- `TUT/runner.js:672–756`
- `MAP/panels/time-history.js:23–29,284–322,695,859–868,1223–1261`

The report already has machinery for a starting snapshot, current measurements, tree status, individual diameter, crown radius and stand summaries.

The comparison appears in History and Results when the lesson enables it. Existing Stage 2 is missing the required connection to the captured Stage 1 reading.

Crown radius currently sits in the extended readings. Diameter, competition and basal area have more prominent comparisons.

**Proposal**

- Capture the real example tree at the first valid opportunity, preferably R1-99 on the intended starter.
- Record the actual year and tree identity.
- Use the existing comparison machinery in Stage 2.
- Make individual diameter and crown radius the two primary teaching readings.
- Keep stand basal area visibly separate from individual crown response.
- Use actual measurement availability and status.
- Present missing or mismatched historical data honestly.

History provides recorded stand information. It does not establish a complete historical canopy reconstruction or a stored measurement history for every individual tree.

The Woodland structure information includes adult-tree species mixing and diameter variation. These are useful structural indicators. They do not establish biodiversity, young-tree survival or a successful ecological transformation by themselves.

---

## 5. Proposed unified tutorial script

Everything in this section is proposed player-facing content.

### 5.1 Presentation rules

Every teaching card has a short title, one immediate instruction and two supporting elements.

**Show me how** is plain, visible inline text. It has no button styling, disclosure arrow, toggle, automatic camera movement or hidden second state.

**Why does this matter?** is the only collapsible teaching explanation.

The tables below use those two phrases as column headings. Each row represents a teaching beat. A beat can update within the same card as the player completes an interaction.

Ordinary gameplay controls, data panels and Work Plan actions retain their normal functions.

Do not place required actions, safety information, corrections or cancellation consequences inside the optional explanation.

### 5.2 Scenario briefing

**Scenario 1 — Transforming a Sitka Plantation**

> You’re taking over a woodland of Sitka spruce. Most of the trees are about the same age and size.
>
> Start by choosing trees to keep. Give selected crowns room where they need it, and protect trees that could provide habitat.
>
> Over the coming years, you’ll return to see what changed and decide where a younger generation could grow.
>
> Your first woodland has two racks. Begin in Rack 1.

**Primary action:** Begin Scenario 1

**Desktop transition**

> Let’s start among the trees. You’ll see your decisions from above when you return to the Woodland Map.

**Map-only transition**

> Let’s start in Rack 1 on the Woodland Map. You can compare crowns, inspect trees and make the same draft decisions here.

---

## Stage 1 — First Thinning

**Year 0 to Year 4**

### Act 1 — Learn to read a tree

**Primary view — 3D Rack 1**

| Beat | Player prompt | Show me how | Why does this matter? |
|---|---|---|---|
| 1. Welcome | **Take a moment to look around.** Walk a little way along Rack 1. Look up at the crowns, then down at the stems. | Walk with WASD. Move the mouse to look around. | A tree’s stem and crown tell you different things about its potential. |
| 2. Find the example | **Find R1-99.** Follow the guide to the tree with the gold ring. Look at its stem and upper crown. | Walk close, aim at the trunk and press E to open the Inspector. | A Crop Tree is one you choose to grow on for future timber. |
| 3. Read the example | **Would you keep this tree?** Compare its stem, crown and position with the trees around it. | Read the available measurements and form information in the Inspector. Close it when you’re ready to mark. | A good stem and a healthy upper crown are useful signs when choosing a Crop Tree. |
| 4. Retain it | **Keep R1-99 as a Crop Tree.** Give it the blue Crop Tree mark. | Equip Crop Tree paint with C. Aim at R1-99 and left-click. | Your mark records a decision. The tree stays standing. |
| 5. Read its neighbours | **Which crowns are pressing against R1-99?** Walk around it and compare the closest rivals. | Face the marked Crop Tree from nearby. Select it to see its competitors. Look up as you move around it. | A nearby tree can compete for crown space. Its position and crown matter when deciding whether to remove it. |
| 6. Choose a release | **Choose one rival to remove.** You can choose a second if the crown needs more room. | Check which paint you’re holding. Equip Fell with X if needed, then aim at your chosen rival and left-click. | Removing a competing tree is called releasing the Crop Tree. The choice depends on the crowns you see. |
| 7. Check the decision | **Look again at R1-99.** Would your draft give it enough room? | Circle the tree. Right-click a marked trunk to clear its mark, or use U to undo your last change. | You can revise a draft before any work is carried out. |
| 8. Find the habitat example | **Find R1-122.** Follow the white ring and inspect this tree. | Aim at the trunk and press E. Look at the stem and branches as well as the Inspector. | A tree can be worth keeping even when it would be a poor choice for timber. |
| 9. Protect it | **Keep R1-122 as a Habitat Tree.** | Equip Habitat paint with H and left-click the trunk. Look for its white habitat mark. | Keeping trees with useful habitat features can provide places for wildlife as the woodland changes. |
| 10. First independent choice | **Choose a Crop Tree yourself.** Look for a strong crown and a promising stem in a space between your existing choices. | Press F for the Field Lens. Amber suggestions give you places to look. Inspect a tree with E and mark it with C and a left-click. | At first thinning, aim for roughly 5–7 m between Crop Trees. The longer-term spacing at maturity is roughly 10–12 m. |
| 11. First independent release | **Decide which neighbours to remove.** Look for one or two crowns competing directly with your tree. | Select your marked Crop Tree, compare its rivals and mark the ones you choose. | The competition display helps you compare neighbours. You make the decision. |
| 12. Second independent choice | **Choose one more Crop Tree.** This time, decide where to look and how much room it needs. | Use F when you want suggestions. Check the stem, look up and compare the neighbouring crowns before marking. | A framework of well-spaced trees is more useful than collecting every suggested tree. |
| 13. Finish the first walk | **See your choices from above.** Return to the Woodland Map when you’re happy with this group. | Close the Inspector or tablet if open. Press Esc and choose Return to Woodland Map. | The map helps you see how your individual decisions fit together across a rack. |

**Completion intent**

On the standard opening, teach one guided Crop Tree and its release, R1-122 and two distinct practice Crop Trees with appropriate release decisions.

Do not require R1-93, a particular ranking number or a second removal. Do not manufacture a rival when no eligible competitor exists.

Keep the player free to return early and finish the incomplete teaching decisions on the map.

### Act 2 — See the decisions from above

**Primary view — Woodland Map, Rack 1 first half**

| Beat | Player prompt | Show me how | Why does this matter? |
|---|---|---|---|
| 14. Return | **Here are your marks in Rack 1.** Find the Crop Trees, the Habitat Tree and the trees you proposed for removal. | Choose Overhead or press T. Drag to move around and use the mouse wheel to zoom. | From above, you can compare crown space across several trees at once. |
| 15. Understand the map | **Find the group you just worked on.** Compare the spacing between your Crop Trees. | Click a marked tree to see its details. Press R to return to the angled view if you lose your place. | Your 3D marks and map decisions belong to the same draft Work Plan. |
| 16. Finish the first half | **Continue across the first half of Rack 1.** Look for suitable spaces between your existing Crop Trees. | Open Overlays and choose Show Crop Candidates. Click a suggested tree or press Tab to visit the next one. | Aim for roughly 5–7 m between Crop Trees at first thinning. You can leave a space empty when there is no suitable choice. |
| 17. Make a map release | **Give a chosen Crop Tree room where needed.** Compare its numbered competitors before deciding. | Choose Retain as Crop Tree. Tick one or two rivals in Competitors, then add the selected trees to the Fell plan. | The numbers help you match a competitor to its position on the map. They describe the competition ranking. |
| 18. Learn the shortcuts | **Try the next tree at your own pace.** | Tab moves through available candidates and then marked Crop Trees. Shift+Tab goes back. Use 1–5 to tick rivals. With the map focused, Spacebar adds the ones you ticked. | Reviewing marked trees helps you find an unfinished choice without adding unnecessary work. |
| 19. Finish this half | **Look over the first half.** Are the Crop Trees reasonably spaced? Is your Habitat Tree protected? | Change any draft marks you want to revise. Choose I’ve finished the first half when you’re ready. | You decide when this part of the rack has received enough attention. |

There is no extra check-my-marks card, temporary named label layer or second welcome.

If the opening walk was incomplete, insert only the corresponding missing actions from the recovery script in Section 6.

### Act 3 — Work independently in the second half

**Primary view — 3D Rack 1, then Woodland Map**

| Beat | Player prompt | Show me how | Why does this matter? |
|---|---|---|---|
| 20. Hand responsibility over | **Now finish Rack 1 yourself.** Walk the second half and decide which trees to keep. | Choose Walk This Rack in 3D. You can also finish this half on the Woodland Map. | You have practised the individual decisions. Now you can judge a larger group. |
| 21. Find the second half | **Find the part of Rack 1 still to review.** | Press T to raise the Field Tablet. Find the outlined half and select a tree inside it to orient yourself. | The tablet connects your position among the trees with the view from above. |
| 22. Walk with the tablet | **Use the tablet to find your way.** | Keep walking with WASD. Expand the tablet when you want a larger view. Press Esc to lower it. | Moving between the two views helps you keep track of the spaces you have already considered. |
| 23. Choose independently | **Look for suitable Crop Trees between your earlier choices.** | Use F for the Field Lens. Inspect with E, then mark the trees you want to keep. | Roughly 5–7 m is a useful first-thinning guide. The framework will change as the woodland matures. |
| 24. Judge the rivals | **Look at each marked crown from more than one direction.** Remove pressure where it needs room. | Face or select a nearby marked Crop Tree. Circle it and compare the rivals while its rings are visible. | A single viewpoint can hide branches and neighbouring crowns. |
| 25. Check the habitat choice | **Keep your Habitat Tree protected.** You can keep another suitable tree here if you wish. | Use the tablet to check your marks. Use H and left-click to mark a Habitat Tree. | Habitat decisions can be spread across the woodland. |
| 26. Return | **Happy with the second half?** Return to see the whole of Rack 1. | Lower the tablet, press Esc and choose Return to Woodland Map. | The overhead view makes it easier to spot an overlooked space or an unintended mark. |
| 27. Finish Rack 1 | **Review the whole rack.** Keep the choices you are happy with and revise anything that looks out of place. | Use Overhead and open the Work Plan. Choose I’ve finished Rack 1 when your review is complete. | A complete review can include leaving some trees and spaces alone. |

The proposed finish action does not require the player to exhaust the candidate list.

### Act 4 — Apply the approach across the woodland

**Primary view — Woodland Map, followed by a short look-only Rack 2 walk**

| Beat | Player prompt | Show me how | Why does this matter? |
|---|---|---|---|
| 28. Select Rack 2 | **Before extending the treatment, choose the trees you want to protect in Rack 2.** | Select Rack 2 using the normal rack controls or press E on the map. Open Overlays and choose Show Habitat Candidates. | Protecting important trees first helps you consider them when reviewing the proposed thinning. |
| 29. Choose habitat | **Choose one or more Habitat Trees.** Compare the available suggestions and decide which to keep. | Select a tree and choose Designate as Habitat Tree or press H. Continue when you have finished choosing. | Different tree forms can offer different habitat opportunities. |
| 30. Extend the treatment | **Use your Rack 1 decisions as a starting point for Rack 2.** | Open Extend Treatment. Check that Rack 1 is the source sample and Rack 2 is selected as the target. | Extending a treatment helps you apply a similar approach across the woodland. |
| 31. Read the proposal | **Look over the suggested Crop Trees and removals.** Check the protected trees and the amount of work proposed. | Compare the preview with the map. If you are happy, choose Apply Marks & Stage Removals. | A proposal is a starting point. Rack 2 can need different decisions from Rack 1. |
| 32. Review both racks | **Look across the whole woodland.** Check the spacing, the protected trees and the proposed removals. | Open the Work Plan or press Shift+R. Adjust any draft orders you want to change. | Reviewing both racks together helps you understand the overall amount of work. |
| 33. Optional pruning | **You can also review pruning where it is available.** | If you want to approve pruning for all eligible Crop Trees, choose Prune All Eligible Crop Trees and review the added orders. | Pruning and removing a competing tree are different operations. Each adds its own work to the plan. |
| 34. Carry out the work | **Ready to carry out your first thinning?** Check the whole Work Plan once more. | Choose Approve. When you are satisfied with the approved plan, choose Execute. Execute carries out the work immediately. | Approval gives you a final opportunity to check the plan before the woodland changes. |
| 35. Walk Rack 2 | **Look at the woodland after thinning.** Walk beneath the crowns and look for the spaces above the stumps. | With Rack 2 selected, choose Walk This Rack in 3D. This visit is for looking only. | Seeing the actual openings helps you connect the plan with its effect on the canopy. |
| 36. Observe the canopy | **Which trees now have more room?** Look up beside a stump and compare the surrounding crowns. | Walk with WASD and look around. Return to the Woodland Map when you’re ready. | Different removals can create different amounts of crown space. |
| 37. Allow time to pass | **Let the woodland grow to Year 4.** | Open More time choices beside Advance Year. Choose Skip to Review for Year 4 and confirm, or advance one year at a time. | The remaining trees need time to respond to the work. |
| 38. First review | **Four years have passed.** Look at the Review Snapshot and remember the changes you expected. | Check the number of trees removed and the readings before and after the work. Choose Finish Stage 1. | The next walk will help you compare your expectations with what has actually grown. |

The optional pruning beat appears only when the corresponding action is genuinely available.

The Rack 2 walk needs no additional tutorial navigation button and no compulsory trunk inspection.

---

## Stage 2 — Return to Your Crop Trees

**Year 4 to Year 8**

The central lesson is deciding whether another release is useful.

| Beat | Player prompt | Show me how | Why does this matter? |
|---|---|---|---|
| 1. Return to Rack 1 | **Go back to the Crop Trees you chose four years ago.** | Select Rack 1 on the Woodland Map and choose Walk This Rack in 3D. | Revisiting earlier choices is how you learn from the woodland’s response. |
| 2. Read the previous work | **Find a stump and look up.** Look for crowns that have grown towards the space beside it. | Walk around an earlier removal and compare the crowns on both sides. | A stump records where work happened. The neighbouring crowns show how the trees have responded since then. |
| 3. Revisit an existing Crop Tree | **Find one of your marked Crop Trees.** Does it still have room? | Aim at the marked trunk and press E. Look up at its crown, then select it to compare competitors. | An existing Crop Tree can still be a good choice even when it needs no further work. |
| 4. Make a decision | **Leave it alone, or choose one or two rivals.** Base the decision on the crown space you can see. | If the crown has room, move on. If a neighbour is pressing into it, compare the numbered rivals before marking anything. | Removing a tree just because it appears on a list can create an opening you do not need. |
| 5. Compare more trees | **Check several of your earlier choices.** Look for differences between crowded and uncrowded crowns. | Use the Field Tablet to find marked trees. Press F when you need the Field Lens. | Different parts of the same rack can need different amounts of work. |
| 6. Consider a new Crop Tree | **Is there a genuine gap in your framework?** You may choose one new Crop Tree if a suitable tree has room there. | Use the Field Lens and compare the candidate with the existing Crop Trees around it. Leave the space alone if you are unsure. | The framework can change as trees grow, compete or disappear. |
| 7. Finish the field review | **Return to compare your observations with the measurements.** | Return to the Woodland Map. Choose whether to keep or revise the draft decisions you made. | The figures can help you check what you thought you saw among the trees. |
| 8. Then vs. Now | **How has your original Crop Tree changed?** Compare its diameter and crown radius. | Open History and find Then vs. Now. Check the tree label and the years shown beside the readings. | Diameter describes the thickness of the stem. Crown radius describes how far the crown extends from it. |
| 9. Interpret the response | **Did the stem thicken? Did the crown spread?** Look for a change, even if it is small. | Compare the two readings for the same tree. Use the competition reading when it is available. | A change in the woodland average can hide differences between individual trees. |
| 10. Review Rack 2 | **Consider whether your approach also suits Rack 2.** | Open Extend Treatment with Rack 1 as the source and Rack 2 as the target. Review the preview where a suitable sample is available. | A treatment that suits one group still needs checking elsewhere. |
| 11. Scan the whole stand | **Look across both racks before deciding.** Are there places where doing less would be better? | Use Overhead. Review the Crop Trees, Habitat Trees, proposed removals and any other orders in the Work Plan. | Looking across the whole woodland can reveal concentrations of work that are easy to miss at ground level. |
| 12. Carry out your decision | **Carry out the work you chose, or leave the woodland to grow.** | If there are orders, review them, choose Approve and then Execute. If you chose no work, leave the plan empty and finish the review. | Choosing to wait is a valid management decision. |
| 13. Advance | **Return at Year 8.** | Check the Work Plan is clear. Use Skip to Review for Year 8 or advance one year at a time. | Another review gives you time to see how the canopy and woodland floor are changing. |

**Completion intent**

Require a meaningful review opportunity and an explicit player decision. Do not require two removal IDs, a new Crop Tree, a successful extension or an execution when there was no work.

A new Crop Tree is optional. The tutorial teaches adding at most one during this follow-up exercise. It should not manufacture a new ecological restriction or invalidate an older woodland that already has different marks.

---

## Stage 3 — Bring On the Next Generation

**Year 8 onwards**

The player connects the view beneath the canopy with the actual regeneration information available on the map.

| Beat | Player prompt | Show me how | Why does this matter? |
|---|---|---|---|
| 1. Look for light | **Walk through a part of the woodland where the canopy has opened.** | Select a rack with a visible opening and choose Walk This Rack in 3D. This is a look-only visit. | The light reaching the ground can vary over a short distance. |
| 2. Look down | **Compare the ground beneath a gap with the ground under a dense crown.** | Walk between the two places. Look for visible seedlings, low vegetation and differences in shade. | Young trees need suitable conditions below the canopy. Existing vegetation can also compete for space. |
| 3. Choose a place to investigate | **Remember a patch you would like to check.** | Use the Field Tablet to locate the patch. Return to the Woodland Map when you are ready. | The map can give you measured information that is difficult to judge by eye. |
| 4. Open Regeneration | **See what is happening on the woodland floor.** | Choose the Regeneration lens or press Shift+2. Switch off unrelated candidate overlays if they obscure the ground. | The Regeneration view brings the conditions for young trees into focus. |
| 5. Compare light | **Find a patch with useful light under a break in the crowns.** | Open Overlays and choose Light Guide. Choose Inspect Cell and click a patch of ground. Compare it with a darker patch. | Different tree species can tolerate different amounts of shade. |
| 6. Check the patch | **What is already growing here?** Check for natural seedlings, bramble, bracken and browsing pressure where the readings are available. | Read the selected cell’s information. Compare a second patch before choosing where to plant. | A patch can have enough light and still be difficult for a young tree to establish in. |
| 7. Choose a species | **Choose Sessile oak or European beech for a suitable patch.** | Choose Plant and select a planting point. Compare the available species with the light reading. | In this simulation, oak needs a brighter place to progress. Beech can tolerate more shade. |
| 8. Protect the planting | **Give your young tree a shelter.** | Check the selected species. Tick Add 8-year shelter, then choose Queue to Work Plan. | A shelter protects a young tree from browsing while it is active. |
| 9. Consider another patch | **Would another planting make sense elsewhere?** You can try the other species if you find suitable conditions. | Inspect another cell before planting. Use the available spot-clearing option only where you decide it is useful. | Planting decisions depend on the conditions in each patch. Existing regeneration may already be useful. |
| 10. Carry out planting | **Check your planting points, species and shelters.** | Open the Work Plan. Review the planting and any additional orders. Choose Approve and then Execute. | The planting appears in the woodland when the approved work is carried out. |
| 11. Find the young trees | **Find the trees you have planted.** | In Regeneration, choose Select Tree and click a planted sapling. Check its species and shelter status. | A planting order records an intervention. Establishment takes time. |
| 12. Allow establishment | **Let the young trees grow until the next review.** | Check the Work Plan is clear. Use the displayed review choice or advance one year at a time. | After several growing seasons, you can compare survival and growth with the conditions you chose. |
| 13. Review the outcome | **How did your young trees get on?** Look at their height, condition and shelter status. | Select the saplings or open their records under Planted saplings. Inspect the surrounding ground again. | Growth, browsing, competition and unsuccessful establishment can all help inform your next decision. |
| 14. Finish Stage 3 | **What would you do differently next time?** Consider what to leave alone as well as where more help might be useful. | Choose Finish Stage 3 when you have reviewed the outcome. | Regeneration is a continuing part of managing the woodland. |

**Completion intent**

The standard route teaches planting and shelter selection through a real completed operation, followed by an establishment interval and review.

Do not require a fixed number of plants, both species or a guaranteed surviving sapling. Where existing data shows a missing eligible shelter, offer the real follow-up shelter action.

If no suitable planting point is currently available, support inspecting existing regeneration and revisiting the decision at a later review. Never instruct the player to make an unjustified removal merely to unlock planting.

---

## Stage 4 — Manage the Whole Woodland

**One independent management cycle, followed by free play**

| Beat | Player prompt | Show me how | Why does this matter? |
|---|---|---|---|
| 1. Read the whole history | **Look back at the woodland you inherited.** What has changed since your first visit? | Open History. Compare the recorded years in Overview and look for the years when you carried out work. | A single visit shows the woodland today. The recorded history helps you understand how it reached this point. |
| 2. Compare structure | **Are the trees becoming more varied in size and species?** | In History, open Details and find Woodland structure. Compare the available readings with your earlier records. | Differences in tree size and species describe part of the woodland’s structure. |
| 3. Check the younger generation | **Look beneath the larger trees as well.** | Use Regeneration to check planted saplings, natural seedlings and the current light conditions. | Adult-tree measurements do not tell you everything about the next generation. |
| 4. Review the framework | **Which Crop Trees need attention? Which have enough room?** | Use the Woodland Map to review marked trees across both racks. Inspect competitors where useful. | As the framework develops, the longer-term spacing is roughly 10–12 m at maturity. Apply that idea gradually as the trees develop. |
| 5. Make your own plan | **Decide what the woodland needs for the next cycle.** You can release a tree, protect habitat, help regeneration or leave the woodland alone. | Use the tools you have learned. Compare the whole stand before putting work into the plan. | Different parts of the woodland can be at different stages of development. |
| 6. Confirm your decision | **Is this the amount of work you want?** | Review the Work Plan. Approve and Execute any work you have chosen. If you want to wait, keep the plan empty. | A review that leads to no work is still a management decision. |
| 7. Complete the cycle | **Allow the woodland to grow to its next review.** | Choose Skip to Review and check the year shown before confirming. You can also advance one year at a time. | Returning after an interval lets you assess the consequences of your decision. |
| 8. Compare the outcome | **What changed during your own cycle?** | Reopen History. Compare the latest readings with the previous review and check the young trees again. | The aim is to learn from the woodland’s response and adapt future decisions. |
| 9. Closing walk | **Walk through the woodland you have been shaping.** | Choose a rack you would like to revisit and open its 3D walk. This visit is for looking only. | Returning to a familiar place helps you connect the recorded changes with what the woodland looks like today. |
| 10. Look around | **Find something you remember from your first visit.** Look up at the crowns, along the stems and down at the woodland floor. | Take your time. Use the Field Tablet if you want to find an earlier choice. Return when you are ready. | Woodland transformation takes repeated decisions over many years. Its progress can be uneven. |
| 11. Finish Scenario 1 | **The woodland is yours to manage.** You have chosen trees to keep, reviewed the effects of thinning and considered how a younger generation can grow. | Choose Finish Scenario 1 to continue in free play. Save your woodland if you want to return to it later. | Future choices depend on what the woodland needs when you next visit. |

The ending must describe only outcomes that actually occurred. If the player had no successful establishment or chose no work, acknowledge those decisions accurately.

The closing walk is a reflection on the current woodland. It does not promise a fully developed multi-aged forest or a particular visual result by a fixed year.

---

## 6. Recovery, exceptions and alternative routes

### 6.1 Incomplete opening or map-only start

Use the following cards selectively. Omit actions already confirmed by the current woodland.

| Missing action | Player-facing recovery | Show me how |
|---|---|---|
| Opening Crop Tree | **Find R1-99 in Rack 1.** Read its stem and crown information and decide to keep it. | Search for R1-99, select it and choose Retain as Crop Tree. |
| Opening release | **Give your first Crop Tree room.** Compare its actual competitors. | Tick one or two eligible rivals and add your selection to the Fell plan. |
| Habitat example | **Keep R1-122 as a Habitat Tree.** | Open Show Habitat Candidates or search for R1-122. Select the tree and choose Designate as Habitat Tree. |
| Independent choices | **Try two choices yourself in the first half of Rack 1.** | Use Show Crop Candidates. Compare the available stem and crown information, then review each selected tree's rivals. |
| Second-half return | **Finish the second half from above.** | Choose Overhead and Show Crop Candidates. Review the outlined half, then choose I’ve finished Rack 1. |

When the named example genuinely cannot be used, say:

> The original example is unavailable in this woodland. Choose an available tree here and use the same checks.

Do not apply this fallback merely because data is still loading.

### 6.2 Non-desktop equivalents

The browser route needs a positive, complete lesson for each walk.

| Intended walk | Equivalent Woodland Map activity |
|---|---|
| Stage 1 opening | Inspect the example trees through the Tree panel, review actual competition and make draft marks. |
| Stage 1 second half | Use the scoped half, candidate overlay, overhead view and tree information. |
| Stage 1 Rack 2 observation | Look at Rack 2 from above after execution. Compare the remaining crowns and actual openings. |
| Stage 2 follow-up | Review existing marked Crop Trees and competition reports in Rack 1. Use Then vs. Now. |
| Stage 3 gap walk | Use Regeneration, Light Guide and Inspect Cell to compare actual conditions. |
| Stage 4 closing walk | Revisit the woodland in angled and overhead views, then compare History and Regeneration. |

Offer these routes without repeated desktop error messages. Preserve the desktop choice when it becomes available.

The absence of the desktop bridge and an unavailable WebGL map renderer are separate conditions. The latter must retain the existing appropriate availability or error handling.

### 6.3 Short exception copy

| Condition | Recommended message |
|---|---|
| Competitors loading | “Reading the trees around your Crop Tree…” |
| No eligible competitor | “There is no available rival to mark here. You can keep this tree and move on.” |
| No candidate in the active half | “There are no more suggestions in this half. Review your existing choices or finish the half.” |
| No suitable new Crop Tree in Stage 2 | “Your existing framework can stay as it is.” |
| No rival ticked | “Tick a competitor before adding it to the Fell plan.” |
| Selection changed | “The selected Crop Tree has changed. Check its competitors before adding work.” |
| Wrong rack | “This part of the lesson is in Rack 1.” Use the actual required rack. |
| Wrong extension source | “Choose Rack 1 as your source sample, then check Rack 2 as the target.” |
| No usable sample | “There is no suitable sample to extend. Review Rack 2 directly.” |
| Extension has no proposed removal | “This preview has no removals. Check Rack 2 and decide whether any work is needed.” |
| Approved plan | “Your Work Plan is approved. Choose Edit plan if you want to change the orders.” |
| Pending operations | “Your Work Plan still contains orders. Review or clear them before advancing.” |
| Walk interrupted | “The walk ended early. Your confirmed draft changes are shown on the map. You can try again or continue here.” |
| Walk refresh failed | “The woodland could not be refreshed. Re-read it before continuing.” |
| Earlier measurement missing | “An earlier reading for this tree is unavailable. Use the current measurements and recorded woodland history.” |
| Earlier tree no longer living | “This tree is no longer living. Review its recorded status and compare a surviving tree.” |
| Shelter missing | “This sapling has no active shelter. Review the available shelter option.” |
| Planting unsuccessful | “This planting did not establish. Check the recorded outcome and the conditions around the patch.” |
| Sapling promoted | “This planting has grown into a full tree. Find it through its planting record.” |
| No work selected | “You have chosen to let the woodland grow. Continue to the next review.” |

These are immediate status messages. None belongs behind the optional explanation.

---

## 7. Completion and progress contract

### 7.1 Proposed stage gates

| Stage | Required evidence or decision | Explicitly avoid |
|---|---|---|
| 1, Act 1 | Named examples when available, genuine linked release practice and two independent practice choices, with recovery for incomplete or unavailable examples. | Fixed rival ID, compulsory rank, blind removal or counting a return as completed practice. |
| 1, Act 2 | First-half review and deliberate finish. | Candidate exhaustion or a quota of additional Crop Trees. |
| 1, Act 3 | Second-half opportunity through the intended walk or map equivalent, followed by whole-rack confirmation. | Passing because one unrelated mark arrived. |
| 1, Act 4 | Rack 2 habitat review, Extend Treatment opportunity, whole-plan decision, appropriate execution evidence, post-work observation and Year 4. | Forced inspection of R2-13 or an invented removal to satisfy progression. |
| 2 | Existing-tree review, comparison opportunity, whole-stand decision, execution if work was selected, Year 8. | Two compulsory removals, compulsory new Crop Tree or compulsory execution of an empty plan. |
| 3 | Ground-condition assessment, real planting and shelter teaching where feasible, appropriate establishment interval and outcome review. | Both species, guaranteed survival or a specific planting count. |
| 4 | History and structure review, explicit independent decision, one subsequent review, closing observation and player confirmation. | Mandatory later removals, compulsory oak planting, fixed Year 24, 36 or 50. |

### 7.2 Evidence principles

- Confirm actions from current authoritative woodland state and valid recorded changes.
- Use existing competition relationships when teaching a particular release.
- Use the current session, area, year and work revision to avoid reusing unrelated evidence.
- Preserve useful earlier baselines across lesson reshuffles.
- Check every supported outstanding order type.
- Keep observation and comprehension separate from mutation checks.
- Never describe a player as having inspected an object when the only evidence is a walk return.
- Allow a deliberate review acknowledgement where the existing contract cannot report the relevant observation.
- Keep the user free to pause or leave the tutorial.

---

## 8. Cross-view implementation handoff

### 8.1 Existing bridge limits

**Verified sources**

- `MAP/walk.js:10–30,257–285,370–449`
- `TUT/runner.js:2212–2219`
- `LAB/src/Ui/MultiApi.UnityBridge.Live.cs:17–93,129–138,184–205,248–287`
- `LAUNCH/RackWalk.cs:58–102`
- `3D/RackSession.cs:426–441,474–479`

The launcher recognises the existing `pocket` and `replicate` tutorial-stage values. Their use is restricted to marking rack walks.

The current map derives live marking largely from capability availability and approval state. The original guided opening and second-half objectives use specific stage and step conditions.

The current Rack 2 after-thinning behaviour is especially fragile. Unity can locally restrict a `replicate` walk under a particular combination of rack, year, work revision, objective absence and actual Rack 2 stumps. This is not a general server-enforced look-only contract.

The bridge already accepts an objective with an ID and title. Mark count targets are optional. The objective is present in the rack snapshot for both marking and observation registrations.

Existing constraints include:

- Objective text of 1–120 characters without control characters.
- A bounded objective payload of 2,048 bytes.
- Optional count fields limited to Crop Tree, Habitat Tree and pending fell.
- Optional count values limited to the supported integer range.
- Authoritative rejection of marking on observe-only walks.

The server supplies resulting marks and competition relationships. It does not report whether somebody looked at a crown, read a measurement or made a thoughtful decision.

### 8.2 Proposed objective agreement

Use the existing registration mechanism. The following are proposed identifiers for the two implementation owners to agree before editing.

| Purpose | Proposed objective ID | Rack | Mode | Existing launcher stage |
|---|---|---|---|---|
| Opening practice | `s1-pocket` | 1 | Mark | `pocket` |
| Independent second half | `s1-replicate` | 1 | Mark | `replicate` |
| Post-thinning canopy | `s1-rack2-canopy` | 2 | Observe | Omit |
| Year 4 follow-up | `s1-follow-up` | 1 | Mark | Omit |
| Regeneration observations | `s1-gap-walk` | Player-selected eligible rack | Observe | Omit |
| Closing walk | `s1-closing-walk` | Player-selected rack | Observe | Omit |

Use simple objective titles that describe the intended task. Remove the compulsory R1-93 reference from the opening objective.

For example, the opening objective can say:

> Rack 1 · Keep R1-99, compare its rivals, protect R1-122 and practise choosing two more Crop Trees.

For the later walks, send the objective ID and title without invented count targets or new request members.

Unity must dispatch the dedicated objective before relying on its current generic count-based guide. `Teaching` currently excludes observe-only sessions. An independent presentation condition is therefore required for guided observations.

This approach fits the reviewed existing contract. It still requires integrated verification.

### 8.3 Return, cancellation and stale responses

`MAP/walk.js` currently performs its tutorial finish callback from a `finally` block. A finish notification can occur even when the woodland reread was unsuccessful.

The new handler should require all applicable conditions before advancing:

1. The expected lesson and step are still active.
2. The result belongs to the intended walk and rack.
3. The woodland session has not changed.
4. The requested and actual modes are compatible.
5. The woodland has been successfully refreshed.
6. The outcome is a normal return or an explicitly chosen map fallback.
7. Any action evidence satisfies the applicable current check.

For a cancellation, timeout or lost session:

- Keep confirmed live changes.
- Preserve the existing recovery and acknowledgement paths.
- Do not silently finish the intended observation.
- Display the refreshed draft and offer retry or map completion.
- Do not use the absence of new marks as evidence of failure on an observation walk.

A Stage 2 visit with zero changes can be a completely legitimate follow-up.

Ordinary free walks outside the relevant active lesson must receive their ordinary guidance. A paused or unrelated lesson should not accidentally launch a first-thinning guide.

### 8.4 Permitted implementation boundaries

**2D work**

Limit changes to `LAB/src/Ui/multi/` and `LAB/tests/`.

Likely relevant files include:

- `tutorial/curriculum.js`
- `tutorial/lessons/01-reading-releasing.js`
- `tutorial/lessons/02-next-generation.js`
- `tutorial/checks.js`
- `tutorial/runner.js`
- `tutorial/persistence.js`
- `walk.js`
- `main.js`
- `store.js`
- `candidate-cycling.js`
- `panels/work-plan.js`
- `panels/time-history.js`
- `map/view25d/adapter.js`
- `encyclopedia/links.js`
- `intro/intro.js`
- `multi.html`
- `multi.css`

Prefer existing registered modules. The curriculum source itself warns that a brand-new module can require resource and route registration outside the permitted 2D scope.

**3D work**

Limit changes to `Assets/`.

Likely relevant files include:

- `3D/RackCoach.cs`
- `3D/RackFirstWalk.cs`
- `3D/RackHalf.cs`
- `3D/RackHudState.cs`
- `3D/RackWalkHud.cs`
- `3D/RackStand.cs`
- `3D/RackSession.cs`
- `3D/RackRelease.cs`
- `3D/RackRingPlan.cs`
- `3D/RackRings.cs`
- `3D/RackSpacing.cs`
- `3D/RackTablet.cs`
- `3D/RackPaintMarks.cs` if the permanent paint treatment changes
- `UI3D/StandaloneSessionMenu.Bridge.cs`
- `UI3D/StandaloneSessionMenu.Welcome.cs`

Use the existing New Input System and existing project resources. Preserve Unity asset metadata.

**Read-only contracts**

Do not change Core, bridge endpoint implementation, launcher validation, save schema, project packages or ecological calculations as part of this tutorial revision.

If the integrated build demonstrates that a proposed objective cannot reach Unity through the existing contract, record the exact failed boundary. Do not encode a later tutorial lesson as a misleading `replicate` stage to bypass it.

---

## 9. Legacy persistence and resume

### 9.1 Three different forms of continuity

**Verified sources**

- `TUT/persistence.js:12–130`
- `TUT/runner.js:1940–2019`
- `TUT/curriculum.js:41–104`
- `MAP/walk.js:45–65`
- `MAP/main.js:2114`
- `LAUNCH/Preferences.cs:14–21`
- `LAB/src/Core/MultiArea/MultiAreaContinuation.cs:926,1096`
- `3D/RackSession.cs:90,459`

| Stored information | Existing behaviour | Required handling |
|---|---|---|
| Tutorial progress | Local tutorial records include active and completed steps, baseline data and Then snapshots. | Migrate the records independently of the woodland save. |
| Woodland continuation | Restores authoritative woodland and work state into a new session. Older continuation versions differ in retained information. | Reconcile against restored marks, orders, year and records. |
| Walk/UI memory | Return receipts, open UI state and Unity's remembered tutorial information have their own storage and identity boundaries. | Treat as supporting context. Never use as sole proof of forestry work. |

The existing tutorial storage key is `ccf.multi.tutorial.v1`. The desktop preferences path explicitly recognises approved keys.

The loader salvages a defined structure. Arbitrary new fields may be discarded unless persistence handling is deliberately updated.

The reviewed continuation logic can restore an approved plan as editable draft work. The current continuation format retains habitat information that older data cannot fully provide. The new session also gets fresh session-scoped checkpoints.

These behaviours differ from briefly pausing and reopening a walk in the same live woodland.

### 9.2 Proposed migration policy

Retain the existing Stage 1–3 lesson identifiers and reuse the existing Stage 4 lesson identifier for the revised independent-management stage.

Retire `s1-05-fifty-year-woodland` from the live curriculum after handling its stored records.

| Existing progress | Proposed destination |
|---|---|
| Untouched opening lesson | New opening briefing and guided example. |
| Earlier navigation or `check-marks` card | Actual return overview or first missing opening action. |
| `crop`, `mark`, `habitat` | First missing teaching decision, using the existing baseline and current marks. |
| `rack1-framework` | First-half review. |
| `walk-mark` | Second-half review, preserving the valid same-session open-half state. |
| `overhead-scan`, `draft-review` | Whole Rack 1 review. |
| Rack 2 habitat or extension cards | Corresponding Rack 2 decision. Preserve actual prior work. |
| Executed first thinning | Post-work observation or the appropriate time/review step. |
| Legacy Stage 2 `compare1` | Preserve the existing migration into Stage 2 review and retain its earlier baseline. |
| Stage 2 `competitors` or `wave2` | Follow-up review using any genuine existing work. |
| Stage 2 executed work | Review comparison or advance to Year 8 as appropriate. |
| Stage 3 existing action | Resume the relevant planting, establishment or outcome step. Never plant twice to satisfy a rewritten action. |
| Existing Stage 4 thinning or planting | New Stage 4 independent review with the earlier real work recognised. |
| Existing Stage 4 later reviews | History and current woodland comparison. |
| Partially completed Stage 5 | New Stage 4 final review or closing walk, according to existing progress. |
| Completed Stage 5 | Preserve Scenario 1 completion, replay availability and existing earned access. |

An earlier completed Stage 4 alone requires deliberate treatment. Under the old course it did not establish completion of Scenario 1. Simply removing Stage 5 would accidentally award completion to those records.

An earlier finished Scenario 1 must not reopen because a newly introduced observation card is absent.

The existing migration code can reopen a completed lesson when an unfamiliar required step appears. Handle finished legacy journeys explicitly before applying general first-unfinished-step selection.

### 9.3 Restart, replay and stale progress

Preserve the current desirable behaviour:

- A cancelled restart leaves current progress and woodland intact.
- A successful replay begins with a fresh Year 0 starter.
- Clear Scenario 1 lesson records only when the new starter is confirmed.
- Include retired Scenario 1 records in that successful reset.
- Preserve unrelated lessons, preferences and separate earned access records.
- When the server has restarted and saved woodlands exist, offer loading.
- When no matching woodland or reliable save information is available, avoid pretending the previous live session still exists.

Do not recreate a Year 0 measurement from a Year 4 or Year 12 woodland. Label missing earlier measurements honestly.

---

## 10. Legacy strings and behaviour to remove or reconcile

**Verified sources**

- `TUT/runner.js:445–514,529–550,1064–1191,1625–1680,2416–2479`
- `MAP/main.js:1077,2678–2712,5066`
- `MAP/store.js:325,725`
- `MAP/map/view25d/adapter.js:807–853`
- `MAP/encyclopedia/links.js:9–29,64–80`
- `MAP/multi.css:1065–1071`

| Legacy item | Required treatment |
|---|---|
| Five-stage and 50-year introductory promises | Replace with four stages and ongoing free play. |
| R1-93 as the compulsory removal | Remove from briefing, objective and teaching prompts. |
| Mandatory competitor number 1 | Replace with comparison and player choice. |
| Temporary named return labels | Retire the tutorial-only drawing, state and cleanup paths where no longer used. |
| `Check my marks` | Remove the card and its dependent progression state. |
| Additional map welcome | Fold into the first useful return card. |
| `Go to Rack 2` tutorial action | Use ordinary rack selection. |
| Conditional R2-13 inspection | Remove the tutorial-specific requirement and copy. |
| Generic inspection interruption | Replace on designated look-only walks through objective-specific guidance. |
| Old chapter labels | Use Stage 1 through Stage 4 consistently. |
| `Show me how` button, toggle and hide states | Render instructional text directly inside the card. |
| Separate expandable tutorial explanations | Consolidate under Why does this matter? |
| Hidden Results dependency | Put the relevant review where the player can actually reach it. |
| Hardcoded Year 4 handling for `advance1` | Use lesson-scoped identifiers or explicit per-step destination data. |
| `historyOpen` and old encyclopedia dependencies | Remap to the new History stage and valid lesson identifiers. |
| Stand Inspection remnants | Check dormant `holdInspection`, `ringLegend` and obsolete spotlight branches before removing unused code. |
| L-only Field Lens prompts | Replace advertised key and every supporting hint with F. |
| Persistent blue floor rings | Remove from normal walking presentation. Preserve readable trunk paint. |
| Automatic repeated candidate fallback | Stop when the active scope is exhausted and explain the result. |

Keep genuine inspection, navigation, Work Plan, History and accessibility controls available. Remove obsolete tutorial dependencies without breaking their ordinary uses.

---

## 11. Verification plan for the implementation owners

No checks in this section were run during the audit.

### 11.1 Existing 2D test coverage to review

Relevant suites under `LAB/tests/` include:

- `s1-tutorial-pacing-20261225/`
- `s1-tutorial-reshuffle-20261225/`
- `tutorial-s1-50yr/`
- `tutorial-stage1-ladder/`
- `tutorial-flow-fix/`
- `tutorial-planting/`
- `tutorial-part1-ui/`
- `wave3-stage1-tutorial/`
- `playtest-tidy/tutorial-restart.test.mjs`
- `candidate-cycling/`
- `walk-rack/`
- `floating-tutorial-ux/`
- `shared/tutorial-opening.mjs`

Existing tests that codify five stages, fixed removals or compulsory late-year goals will need intentional revision. Preserve regression coverage for previous saves, restart behaviour, unavailable controls and authentic execution evidence.

### 11.2 Required behavioural matrix

| Test | Expected observable result |
|---|---|
| Fresh desktop opening | Scenario briefing leads to gentle 3D orientation, then R1-99. No compulsory rival is revealed before the actual report. |
| Alternative opening rival | A valid eligible rival other than R1-93 can complete the release exercise. |
| Optional second rival | The player can choose one or two without getting contradictory prompts. |
| Wrong mark and undo | Corrected marks update the guide and the actual draft. |
| R1-122 | The approach uses a clear white ring, and the resulting protected designation survives return. |
| Two independent examples | The guide recognises distinct practice choices without awarding duplicate work. |
| Opening early return | The map shows current marks and asks only for missing actions. |
| First map arrival | Ordinary marks are visible immediately, with no compulsory second check or temporary named label layer. |
| Map shortcuts | Tab visits unmarked candidates then marked trees. Shift+Tab reverses. No half leakage after exhaustion. |
| Empty competitor selection | Spacebar adds no work. |
| Switched Crop Tree | Old rival selections do not carry into the new report. |
| Inspector coexistence | E displays the Inspector and a readable current teaching instruction simultaneously. |
| Field Lens | F toggles the interface. Ground suggestions remain subtle. |
| Nearby competitor focus | Only one marked Crop Tree's competitors appear. Circling preserves focus and moving away clears it. |
| Tablet movement | WASD moves the player with the tablet raised. Expansion and deliberate selection remain usable. |
| Escape priority | The tablet lowers before pause. The Inspector/list closes before pause. |
| Second-half no additional work | A completed player review can finish without manufacturing an extra mark. |
| Interrupted second half | Confirmed changes survive. The lesson offers retry or map completion without falsely certifying the entire half. |
| Rack 2 habitat choices | The player can keep several trees before extending treatment. |
| Extend preview | Correct sample and target are visible. No compulsory R2-13 inspection appears. |
| No extension sample | Review continues through the manual approach without demanding arbitrary removals. |
| Batch pruning | The available action adds genuine pruning orders. It does not approve the Work Plan. |
| Approval and editing | Approval changes plan state. Editing restores the draft. Execution applies the selected work once. |
| Post-thinning Rack 2 walk | The registered walk is observe-only. No spray action or unrelated trunk inspection is requested. |
| Stage 2 zero work | Several uncrowded Crop Trees can be reviewed and Year 8 reached without removal or execution. |
| Stage 2 one or two rivals | Both legitimate decisions can finish the review. |
| Stage 2 comparison | The same real tree and correct measurement years appear, including crown radius and diameter. |
| Stage 3 species and shelters | Oak and beech are both teachable choices. Shelter status matches the actual order and resulting sapling. |
| Unsuccessful establishment | A dead, browsed or promoted planting can still be reviewed honestly. |
| Stage 4 independent cycle | A cycle with work and a cycle with no work both reach the closing observation. |
| Closing walk | The correct dedicated look-only guide appears before free play. |
| Browser-only route | All four stages can be completed through meaningful map equivalents. |
| Legacy save | Older lesson records resume sensibly without duplicate planting, removal or unexpected reset. |
| Completed old Stage 5 | Completion and replay remain available. |
| Completed old Stage 4 only | Progress reaches the appropriate new final review without accidental legacy completion. |
| Cancelled restart | Existing woodland and progress remain unchanged. |
| Successful replay | A new Year 0 starter opens and retired Scenario 1 records cannot resurrect old progress. |
| Failed reread or stale walk | The lesson does not advance on an unrelated or unsuccessful refresh. |

### 11.3 Visual acceptance

The integrated review should include recorded evidence of:

1. The first approach to R1-99.
2. A close Crop Tree competitor comparison while circling.
3. The white R1-122 teaching cue.
4. The combined guide and Inspector.
5. The raised Field Tablet while walking.
6. The quiet woodland floor with the Field Lens off and on.
7. The immediate first return to the Woodland Map.
8. The Rack 1 half boundary and candidate exhaustion message.
9. The Rack 2 post-thinning canopy.
10. The Stage 2 diameter and crown comparison.
11. The Stage 3 ground-condition and planting workflow.
12. The Stage 4 History review and closing walk.

Source inspection cannot establish whether the rings are too bright, the overlay obscures stems, the tablet is comfortable while walking or the opening sequence feels too long. Those remain player-review decisions.

---

## 12. Recommended implementation order

1. **Agree the four-stage spine and objective IDs.** Resolve the shared meaning of a completed opening group, a finished rack, a no-work review and a returned observation.
2. **Implement Stage 1 end to end.** Align named examples, remove the duplicate return exercise, fix second-half completion and establish the real Rack 2 observe-only walk.
3. **Implement the control changes in 3D and the scoped map shortcuts.** Verify that selecting and inspecting trees remain safe and understandable.
4. **Implement Stage 2.** Make the follow-up walk, zero-work decision and real Then vs. Now comparison the centre of the lesson.
5. **Implement Stages 3 and 4.** Connect ground observations, actual regeneration data, establishment and independent decision-making.
6. **Migrate legacy progress before changing the final completion interpretation.** Verify old completed and partially completed courses separately.
7. **Run integrated desktop and browser-only playthroughs.** Resolve contradictions where the two views see the same woodland differently.

The most important acceptance question is whether a player can make a reasonable forestry decision, including doing nothing, and have both views recognise that decision consistently.

The tutorial succeeds when the player reaches free play knowing how to inspect a woodland, judge where work is useful, carry out a considered plan and return to learn from the result.
