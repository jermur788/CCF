# CCF — Independent review result: parallel development architecture

**Date:** 2026-12-01 | **Status:** REVIEW COMPLETE — recommendation only, for the Overall Manager and owner
**Reviewer:** Claude Opus 5.5 (`claude-opus-5-5`), running in Claude Code. Reasoning effort as configured by the host. I could not confirm a "high" setting from inside the session.
**Input handoff:** [`95128c9c…/Docs/Handoffs/Architecture/CCF-PARALLEL-DEVELOPMENT-ARCHITECTURE-OPUS55-INDEPENDENT-REVIEW-20261201.md`](https://github.com/jermur788/CCF/blob/95128c9c22b59481a07cb9fcd5144d5df99d96c1/Docs/Handoffs/Architecture/CCF-PARALLEL-DEVELOPMENT-ARCHITECTURE-OPUS55-INDEPENDENT-REVIEW-20261201.md)
**Class:** PACKET ONLY, read-only. This review does not authorise any policy, branch, source or canonical-document change.

## 0. Access, identity and the refs I reviewed

**How I accessed the repository.** I read Git objects with `git fetch` and `git show`/`git log`/`git diff` against remote refs. I did not check out, build, run tests, start a server, run Unity, or touch any worktree. I used no physical lease. Every source fact below comes from those Git objects at the SHAs listed. The local checkout's state was not used as evidence.

| Ref | SHA | Role in this review |
|---|---|---|
| `origin/main` (live at review time; same as the packet's snapshot) | `bdeb6a324acaf4129c10fb0846faac8b64974360` | Canonical docs, coordination ledger |
| `origin/integration/2d-sim` (live 2D trunk) | `468079ddfcac2b69c1db000d5dcf739bfdf11fae` | Actual 2D source architecture |
| `origin/feat/multi-2d-fullscreen-map-layout-20261201-v1` | `e5e01132` | In-flight UI/map work, not merged |
| `origin/docs/multi-2d-functional-25d-v1-draft-20261201` | `76850a2d` | Draft 2.5D spec, not approved |
| `origin/feat/multi-2d-phase1-save-e2e-20261124-v1` | (0 ahead of trunk) | Already contained in the trunk |

**Canonical context stamp.** I found no single context commit that covers both trees. `main` carries the canonical documents (latest canonical-text commit `bdeb6a32`, "plain owner language and shared-engine simulation boundaries"). All 2D source lives on `integration/2d-sim`, which is **2,329 commits ahead of and 68 behind** `main`. A future production packet needs **two** pins: the `main` docs SHA and the trunk source SHA. The November 19 stamp `852304d8` is stale for both.

**Intake registration.** `Docs/Project/coordination/active-tasks.md` is single-writer and maintained by the Manager (AgentWorkflow → *Live task locks*). The packet forbids live lock edits, so I did **not** edit it. Reviewer status for the Manager to record: READY → RUNNING (on intake) → **COMPLETE** (this document).

---

## 1. Executive verdict

| Proposal | Verdict |
|---|---|
| Owner's three persistent branches (engine / UI + tutorial / map) | **DO NOT ADOPT as stated** |
| Manager's expanded architecture (A–G) | **ADOPT WITH CHANGES**: keep B, drop A, and recognise that most of C and E **already exist** |

**In one paragraph.** CCF already runs a rolling-integration trunk, and it is not slow at the Git level. `integration/2d-sim` took **32 first-parent merges in about 6 days** (2026-11-25 → 12-01). The median gap between a feature's last commit and its merge was **about 2 hours**, and the worst was about 23 hours. CCF features are **vertical slices**: each one touches engine, save block, API route, UI panel, map layer and tests. Persistent *horizontal* branches (engine / UI / map) would cut every feature across two or three branches. They would also add a second merge layer on the files that already collide most. The actual throughput limits come from three places: the per-feature **ceremony** around each merge, a small set of **hot UI-shell files**, and routing **every next step through one Manager round-trip**. More branches fix none of these. The fix is **path-owned lanes on the existing trunk, each with a pre-approved backlog**, plus a short pilot that measures the result.

**The single highest-leverage change.** Give each of about 4 path-owned lanes a **pre-approved backlog of 2–3 bounded packets**. Then let the one integrator merge any lane's branch into `integration/2d-sim` once it has **2d-gate PASS and one approving review of the exact final head**. No stream-branch layer, and no Manager round-trip between consecutive packets in the same lane.

**Is the proposed number of concurrent streams justified?** **No, not eight.** The evidence supports **4 implementation lanes, 1 integrator and on-demand reviewers** now. Browser-only research and spec work can run alongside without limit. Move to 5–6 only if the pilot criteria in §8 are met. "Map graphics", "map interaction", "general UI" and "tutorial" all write the same ~10 shell files (§3.3). A standing "performance" lane writes the same files as growth.

---

## 2. Actual architecture (observed at `468079dd` unless stated)

### 2.1 Facts

- **Two separate products share almost no runtime.** The Unity 3D game (`Assets/ForestPrototype/**`, 198 `.cs` files) and the 2D .NET simulator (`Tools/MultiRackSitkaP1Lab/**`) are independent. The only compile link is that `src/Core/SitkaP1.Core.csproj` includes **two** Unity source files read-only: `Assets/ForestPrototype/SitkaGrowthModel.cs` and `SimulationRandom.cs`. There is no shared engine that one "engine team" could own across both.
- **P0 is a pinned binary.** `SitkaP1.Core` references `SitkaLab.Core.dll` from `.p0ref/` and checks its SHA-256 (`9a99f781…`) before every build (`VerifyP0CoreReference`). `Tools/MultiRackSitkaLab/**` is protected by gate stage G7.
- **2D projects:** `SitkaP1.Core` is the simulation, all of it. `SitkaP1.Ui` is an ASP.NET loopback host plus **embedded** ES-module front-end; it is deliberately outside the `.sln`. There are also `SitkaP1.Cli` and nine feature test projects plus `Core.Tests` and `Phase1.Save.Tests`.
- **The simulation is authoritative in C#.** `MultiAreaContracts.cs` defines `MultiAreaSourceToken`, which covers manifest hash, area set, ecological year, annual revision, work revision and model versions. It also defines `MultiAreaFence(SessionId, Source, PlanStateRevision)`, `MultiAreaWorkOrder(AreaId, TreeId, WorkAction, Reason)`, `MultiAreaApprovedPlan`, `MultiAreaWorkEvent`, `MultiAreaExecutionResult(… Replayed)` and `MultiAreaCommandResult(View, Execution, …)`. Its comment says: "Any change refuses a fenced command whole."
- **The command surface already exists** as about 40 routes in `src/Ui/MultiRoutes.cs`. Examples: `api/multi/crop/mark`, `pending/add`, `plan/approve`, `plan/execute`, `plan/cancel`, `year/advance`, `year/skip`, `year/preview-review`, `view`, `hit`, `save`, `load`, `saves/recover`, `woodland/new`, `economy/quote`.
- **The map is behind a renderer contract already.** `src/Ui/multi/map/contract.js` defines an immutable `MapFrame`, normalised `MapIntent`s (`point-click`, `juvenile-pick`, `rank-toggle`, `camera-change`), `MAP_RENDERER_METHODS` and `assertMapRenderer`. It also states that renderers compute zero forestry, ecology or economy values (D-020). `main.js` builds the frame and checks `svgRenderer` against the contract. `renderer-svg.js` imports only `dom.js` and `contract.js`, not `store.js`.
- **The tutorial already observes engine state, not clicks.** `src/Ui/multi/tutorial/checks.js` contains pure read-only checks over the engine snapshot. Examples are `cropTreeCountIncreased` (read from the C# woodland summary), `planApproved` and `fellExecutedSinceBaseline`. The last one requires `source.workRevision` to rise past a baseline **and** a recorded work event with at least one fell. `yearReachedReviewTarget` uses the engine's own review target. Progress is browser-local under the key `ccf.multi.tutorial.v1` and never goes into saves (`persistence.js`). Chapter 1 is written. Chapters 2–4 are **data-only stubs** (`availability: 'outline'`, no steps).
- **Saves are extended through a fail-closed registry.** `src/Core/Saves/FeatureBlockRegistry.cs` registers 7 Save v3 feature-block codecs. Each feature adds one codec and one `Register(...)` line.
- **The trunk gate is substantial and automated.** `build/2d-gate.sh` runs G0 preflight, G1 build at 0 warnings, G2 all suites (Core ≥314, Save ≥52, multi-area UI smoke ≥363, single-area smoke ≥250 with 4 known failures, CLI safety, build-output safety, P0 isolation), G3 nine frozen SHA-256 anchors, G4 committed golden saves, G5 payload budgets, G6 determinism grep, G7 protected paths, and an optional B (Edge browser) stage. It refuses on a dirty tree.

### 2.2 Dependency graph (observed)

```mermaid
graph LR
  subgraph Unity["Unity 3D game (Assets/ForestPrototype) — separate product"]
    U1[SitkaGrowthModel.cs]
    U2[SimulationRandom.cs]
    U3[~196 other Unity .cs<br/>scenes, prefabs, art]
  end
  P0[(P0 SitkaLab.Core.dll<br/>pinned SHA-256, protected)]
  subgraph Core["SitkaP1.Core — authoritative simulation"]
    MA[MultiArea/*<br/>AnnualPipeline, MultiAreaContinuation,<br/>Commands.*, Contracts, UiReadout, HistoryQuery]
    NP[NaturalProcesses/*<br/>Deadwood, Senescence, Jay, Storm]
    SW[SpeciesWave2/*<br/>ScotsPine, BirchAlder]
    EC[MultiArea/Economy/*]
    FM[ForestMaker + CustomWoodlandBuilder]
    WI[WoodlandImport/*]
    SV[Saves/* SaveV3 + FeatureBlockRegistry<br/>Phase1/* legacy save]
    RS[RngSalts.cs]
  end
  subgraph Host["SitkaP1.Ui host (C#)"]
    RT[MultiRoutes.cs ~40 routes]
    AV[MultiApi.View.cs 87 KB<br/>MultiApi.*.cs]
  end
  subgraph Page["/multi page (embedded ES modules)"]
    HT[multi.html 94 KB / multi.css 99 KB]
    MJ[main.js 80 KB]
    ST[store.js]
    AP[api.js / commands.js]
    PN[panels/* dialogs/* modes/*]
    MC[map/contract.js]
    MR[map/renderer-svg.js 117 KB]
    TU[tutorial/runner + checks + lessons]
  end
  U1 -. compile-link read-only .-> Core
  U2 -. compile-link read-only .-> Core
  P0 --> Core
  NP --> MA
  SW --> MA
  EC --> MA
  FM --> MA
  MA --> SV
  RS --> MA
  Core --> RT
  RT --> AV
  AV -->|JSON view / fenced commands| AP
  AP --> ST
  MJ --> MC
  MR --> MC
  MJ --> MR
  MJ --> PN
  MJ --> TU
  TU -->|reads engine snapshot only| ST
  PN --> AP
```

### 2.3 Where merges actually collide

I counted how often each file changed across the 32 first-parent merges into `integration/2d-sim` since 2026-11-25. Docs are excluded.

| Times touched (of 32) | File | Owner it would need |
|---|---|---|
| 15 | `src/Ui/multi/multi.html` | UI shell |
| 14 | `src/Ui/MultiRoutes.cs` | UI shell / API |
| 13 | `multi/main.js`, `multi/api.js`, `src/Ui/MultiApi.View.cs` | UI shell |
| 12 | `multi/store.js`, `multi.css`, `map/renderer-svg.js`, `commands.js` | UI shell / map |
| 11 | `tests/Core.Tests/Program.cs`, `MultiArea/MultiAreaContinuation.cs`, `panels/time-history.js` | Registration / engine |
| 9 | `panels/work-plan.js`, `panels/inspector.js`, `modes/interactive.js`, `dialogs/woodland.js`, `dialogs/saves.js`, `MultiApi.Woodland.cs`, `MultiApi.Stand.cs` | UI shell |
| 7 | `Saves/SaveV3Codec.cs`, `RngSalts.cs`, `MultiAreaUiReadout.cs`, `AnnualPipeline.cs`, `ForestMakerGenerator.cs` | Engine registration |
| 6 | `SitkaP1.Ui.csproj`, `FeatureBlockRegistry.cs`, `build/2d-gate.sh` | Registration / gate |

The in-flight **fullscreen map layout** branch (`e5e01132`, 7 ahead and 13 behind the trunk) is meant to be "map/UI" work. It changes 17 UI files, including `tutorial/runner.js` and `tutorial/lessons/controls.js`. Those are the same files that Tutorial Part 1 (`79d56047`) changed. **This is direct evidence that "map", "UI" and "tutorial" are not file-disjoint today.**

### 2.4 Ownership and conflict matrix (proposal for lane path sets)

| Path set | Proposed single owner | Can others write? | Conflict nature |
|---|---|---|---|
| `src/Core/<NewFeature>/**`, `tests/Core/<NewFeature>/**`, new `.csproj` | Engine lane N | No | None (new files) |
| `RngSalts.cs`, `FeatureBlockRegistry.cs`, `SaveV3Codec.cs`, `Core.Tests/Program.cs`, `baseline-counts.json`, `SitkaP1.Ui.csproj` | Integrator resolves; lanes may **append** registration lines | Append only | Textual and mechanical. RNG salt and save-key uniqueness are semantic, but the existing fail-closed checks catch duplicates |
| `MultiArea/AnnualPipeline.cs`, `MultiAreaContinuation.cs` | Engine lanes, **declared in the packet** | One engine lane at a time per feature step | **Semantic**: the order of ecological steps changes outcomes. Needs review, not just a textual merge |
| `multi.html`, `multi.css`, `main.js`, `store.js`, `api.js`, `commands.js`, `panels/**`, `dialogs/**`, `modes/**`, `MultiRoutes.cs`, `MultiApi.*.cs` | **UI-shell lane** (one writer) | No | Textual and semantic. This is the real serial point |
| `map/renderer-<new>.js` + vendored library | Map/2.5D lane | No | None until wired into `main.js` (UI-shell owns the wiring) |
| `map/contract.js` | UI-shell lane, changed only by approved contract amendment | No | Shared contract |
| `tutorial/lessons/0[2-4]-*.js`, `tutorial/curriculum.js` | Tutorial lane | No | None |
| `tutorial/checks.js` | Tutorial lane, **append-only** new checks | Append only | Low |
| `tutorial/runner.js`, `lessons/controls.js` | UI-shell lane | No | Collides with layout work (observed) |
| `build/2d-gate*`, `frozen-anchors.json`, `protected-paths.txt` | Integrator, G3 review | No | Measurement integrity |
| `Tools/MultiRackSitkaLab/**` (P0), `src/Ui/wwwroot/**` | **Nobody** (protected) | No | — |
| `Assets/**`, `ProjectSettings/**` | Unity lane, serialised, separate scope | No | Serialised YAML |

---

## 3. Bottleneck diagnosis (ranked)

Wall-clock times for reviews, gate runs, Manager turnaround, owner playtests and subscription quota are **UNKNOWN**: none of them is recorded in Git in a form I could measure. The latencies below come from **commit timestamps**, which can differ from push times.

| Rank | Bottleneck | Evidence | Type | Likely impact |
|---|---|---|---|---|
| 1 | **Fixed per-feature ceremony**: spec → packet → worker → review → re-review/delta review → integrator combine → combine record → integration receipt → roadmap sync → coordination entry | 42 `review/multi-2d-*` branches for 36 `feat/multi-2d-*` branches. `-r2`/`-r3` review rounds exist (tutorial Part 1, woodland inspection Part 2 R3). There are separate `docs/*combine-record*`, `*integration-receipt*` and roadmap-sync commits (16 non-merge first-parent commits since 11-25, nearly all docs). Save E2E needed a further "exact-final delta review" after approval | Qualification + approval | **High.** Inference: several hours of elapsed time and several agent invocations per feature, independent of code size |
| 2 | **Single Manager dispatch path**: each next packet is issued after a Manager triage turn, often relayed by the owner | AgentWorkflow *Manager continuation after worker handoff*; every step has a Manager handoff document | Approval / dispatch | **High** once there are more workers (inference). Extra coding capacity sits idle waiting for the next packet. Wall time UNKNOWN |
| 3 | **UI-shell hot files** | §2.3: `multi.html` in 15/32 merges; `main.js`/`api.js`/`MultiApi.View.cs` in 13/32; the fullscreen branch overlaps tutorial files | Merge mechanics + semantic | **Medium now, High with more UI lanes** |
| 4 | **Coordination ledger size** | `active-tasks.md` on `main` is **903 KB / 1,132 lines**, with 62 commits since 11-14. AGENTS.md tells every worker to fetch it at task start | Context cost | **Medium.** Inference: a large context tax and a source of stale-entry confusion for every worker and reviewer |
| 5 | **Single integrator and heavy gate** | One integrator. `2d-gate.sh` is about 2,000 lines, needs a clean tree, a network namespace and Edge for stage B. Known non-green items (4 single-area smoke baseline failures, host-NA C7/C8, `p0-isolation` sometimes NOT RUN) need interpretation each time | Qualification | **Medium.** Gate duration UNKNOWN; it caps merges per day |
| 6 | **Batching waits** | The Part 1 engine merges for Scots pine, inspection and Jay (11-27) waited 15–23 h, then merged within about 1 minute of each other at 11-28 00:59–01:00. That pattern points to an integration window, not conflicts | Serial merge scheduling | Low–Medium |
| 7 | Git merge mechanics themselves | Median tip-to-merge gap about 2 h; most feature branches live 0.5–8 h; plain `--no-ff` merges | Mechanics | **Low** |

**The conclusion that matters.** The owner's premise is that "integration into main is the bottleneck". It does not match the repository. **`main` receives no 2D code at all.** Its recent commits are coordination and docs. `integration/2d-sim` is already the rolling combined candidate, and it moves several times a day. The serial cost sits around each merge (ranks 1, 2 and 4), not in the merge itself. This is an inference from Git evidence. The owner may be counting the wait for packets and approvals as "integration". If so, the diagnosis is the same.

---

## 4. Topology options compared

| Option | Merge tax | Conflict exposure | Fit to vertical features | Protects saves/sim | Verdict |
|---|---|---|---|---|---|
| **0. Control**: current trunk, current ceremony | Low | Medium | Good | Good | Baseline |
| **1. Owner**: 3 persistent stream branches → periodic main | **Adds a second layer**: feature→stream→combine | **High.** The hot files live in all three streams; divergence grows over days, not hours | **Poor**: a feature such as deadwood (engine + save + lens + panel) spans 3 streams | Weaker: saves and sim change on the "engine" stream while UI tests run against an older engine | **Reject** |
| **2. Manager A**: 3 durable streams + feature branches + exact-SHA candidates | Same as 1 plus candidate assembly | High | Poor | Same as 1 | **Reject** |
| **3. Manager B / recommended**: short-lived feature branches → one trunk (`integration/2d-sim`), path-owned lanes, `--no-ff` merges, `main` for canonical docs and release snapshots | Lowest | Contained to declared hot files with one owner | Good | Good: every merge passes the full trunk gate | **Adopt (mostly already in place)** |
| **4. Component versioning in-repo** (e.g. Core as a versioned package that the UI pins) | Version-bump tax on every engine change | Low | **Poor**: almost every UI feature needs new engine readout | Good | Reject now; the coupling is too tight |
| **5. Feature flags** | Low | Low | Good for isolated presentation only | **Dangerous if used for sim/save** | Trial **only** for presentation (e.g. a 2.5D renderer selector that is not saved) |
| **6. Microservices / multiple repos** | High | — | — | — | Reject: no evidence; loopback single-process host by design |

**Ancestry.** Keep `--no-ff` merges from the real feature head. Do **not** squash or cherry-pick into the trunk. The trunk's review trail cites exact feature SHAs (e.g. "approved 9413595b"). A squash breaks that link, and a cherry-pick creates duplicate commits that later conflict. `--no-ff` also makes each feature revertable as one unit (`git revert -m 1 <merge>`).

**Strongest argument against my own recommendation.** It concentrates all UI work in one UI-shell lane, so UI throughput stays roughly serial. The answer is not more UI branches. It is: (a) keep engine Part 1s in parallel and queue their Part 2 UI work into the shell lane, which is the pattern the project already uses successfully; (b) put isolated presentation such as the 2.5D renderer and tutorial content in new files behind existing seams; (c) only if the pilot shows the shell lane is the binding limit, do one **bounded mechanical split** of `multi.html`/`main.js` so features add files rather than edit shared ones. That is refactoring for throughput, and it should happen only on measured evidence.

**Simpler alternative to everything.** Keep the current topology. Just (1) declare 4 lane path sets, (2) pre-approve a short backlog per lane, and (3) cut the review ceremony to one review of the final head for routine work. That is what I recommend. It is deliberately close to the control.

---

## 5. Can UI/tutorial, map and engine really proceed independently?

**Partly. Here is where and why.**

- **Engine ∥ everything: yes, for "Part 1 engine" slices.** Precedent: four Part 1 engines (Scots pine, inspection, Jay/windstorms, birch/alder) were built concurrently and merged within one minute of each other on 11-28. They wrote new folders and appended registration lines. The limit: two features that both insert annual steps into `AnnualPipeline.cs` interact ecologically. Their **Part 2s must be sequenced**, and their combined effect needs one review with real multi-area runs.
- **Tutorial ∥ map: yes, if each stays in its own files.** Chapters 2–4 live in new lesson files plus append-only checks. They are blocked on **owner-approved chapter text** (ecological content must not be invented) and, for any check that needs a new engine readout, on a UI-shell/API change to `MultiApi.View.cs`.
- **Map (2.5D) ∥ UI: only for the renderer body.** The contract exists, but the draft spec itself records that `main.js` still calls SVG-specific helpers (`resolveMapPoint`, legend) directly. So step A (wiring the contract fully in `main.js`) belongs to the UI-shell owner and is sequential. Step B (a new renderer behind the contract, fed by a recorded real `MapFrame` fixture) is concurrent. The 2.5D spec is **DRAFT** with OQ-01–05 open. Vendoring Three.js is a **new external dependency**, which needs owner approval.
- **"UI team uses current map, map team uses current UI": not as separate branches.** They share the shell files. As one shell lane with the map renderer as a separate lane, it works.
- **Duplicated business rules:** the existing code already prevents this. Renderers compute zero forestry values (contract header). Tutorial checks do "no arithmetic on forestry or stand quantities" (`checks.js` header). Keep both as review checklist items.

### 5.1 The minimal compatibility contract: it already exists; do not build a new one

The Manager's section C asks for versioned contracts covering IDs, coordinates, commands, results, events, revision fences and errors. **Those are all present.** I recommend **no new framework or abstraction**. Instead, add a short **one-page contract index** (docs only) that points lanes to the existing types. The example below uses the real types. JSON field names are illustrative, not verified on the wire.

```text
Read:     GET  api/multi/view                → MultiAreaSessionView { sessionId, planStateRevision,
                                                  source: MultiAreaSourceToken{ ecologicalYear, annualRevision,
                                                  workRevision, manifestContentHash, areaIds, model versions… },
                                                  areas[{ areaId, cropTreeIds[], … }], pending[], approved, events[] }
Command:  POST api/multi/crop/mark   { fence: MultiAreaFence{ sessionId, source, planStateRevision },
                                       areaId: "<area id>", treeId: "<tree id>" }
Result:   MultiAreaCommandResult { view: <new MultiAreaSessionView>, execution: null }
Execute:  POST api/multi/plan/execute { fence, executionKey } → MultiAreaCommandResult{ view, execution:
            MultiAreaExecutionResult{ executionKey, ecologicalYear, workRevision, replayed } }
Failure:  any fence field differs from the server's current token → the whole command is refused
          (stale view); page re-reads view. No partial application. Identical retry with same executionKey → replayed=true.
Units:    map positions in experiment metres (xM, zM) and area-local (u, v); IDs are opaque strings scoped by areaId.
Tutorial "progress event": no event bus. After each render the runner builds a snapshot and evaluates pure checks, e.g.
          fellExecutedSinceBaseline ⇔ view.source.workRevision > baseline.workRevision
                                     ∧ ∃ event with workRevision > baseline and ≥1 fell.
```

The only contract work I would allow now: (1) step A of the renderer seam, owned by the UI shell; (2) **append-only** new view fields when a tutorial check or renderer needs engine data, added by the API owner, and never computed in the page.

---

## 6. Near-term parallel task matrix (proposal only, no grants)

| Lane | Currently valuable work | Allowed paths (proposed) | Depends on | Class | Testing |
|---|---|---|---|---|---|
| **E1 Engine** | Next Part 1 engine from the roadmap queue (e.g. a Track C or D engine slice, if approved) | `src/Core/<Feature>/**`, `tests/Core/<Feature>/**`, append-only registrations | Approved spec | **Concurrent** | Feature tests + 2d-gate at merge |
| **E2 Engine** | A second, unrelated Part 1 engine | Same pattern, a different folder | Approved spec; must not reorder `AnnualPipeline` together with E1 in the same window | **Concurrent** | Same |
| **U UI shell** | (1) Land the fullscreen layout (rebase over the 13 trunk commits, re-gate); (2) then the oldest queued Part 2 UI; (3) renderer-seam step A | Shell files in §2.4 | Nothing for (1) | **Sequential within the lane**, concurrent with the others | Feature Edge drive + 2d-gate `--browser` |
| **T Tutorial** *or* **M 2.5D renderer** (pick one for the pilot) | T: Chapter 2 lesson data + append-only checks. M: step B primitive renderer against a recorded frame fixture | T: `tutorial/lessons/02-*.js`, `curriculum.js`, `checks.js` (append). M: `map/renderer-*.js`, vendored library | T: **owner-approved chapter text**. M: **2.5D spec approval + dependency approval** | **Blocked on owner decision** until approved; then concurrent | T: Edge real-engine lesson drive. M: frame-fixture tests, then a combined run after U finishes step A |
| **I Integrator** | Merge in readiness order, resolve registration conflicts, run the gate, revert on failure | Trunk merge commits, gate data | — | Continuous | 2d-gate full |
| **Browser-only** (any number) | Research for Track C/D, drafting chapter text, spec drafting, reviews | Docs/specs on docs branches **based on the trunk** for 2D work | — | **Concurrent** | Docs checks |
| **Unity/3D** | Not part of this throughput plan | `Assets/**` | G5 decision (§10, D1) | **Separate and serialised** | Unity tiers |

**Hypothetical first integration sequence (pilot week):**
1. U: fullscreen layout merges first, because it overlaps tutorial files and should not be rebased twice.
2. E1 and E2 Part 1 merge whenever ready, in either order. If E2 fails the gate, revert its merge (`-m 1`). E1, U and T keep going on the trunk untouched; E2 fixes on its own branch and re-merges.
3. U: Part 2 UI for E1. A merge conflict in `MultiApi.View.cs` is resolved by U, not by the integrator guessing.
4. T or M merges once approved.
5. End of week: one owner playtest of the trunk head running a real loop: woodland → mark crop trees → pending fell → approve → execute → advance year → review, plus Save → restart → Load → continue. This is the **only** batched owner checkpoint.

**When to scale beyond 4 lanes:** add a lane only if, during the pilot, (a) the integrator queue was empty at least half the time; (b) at most one hot-file conflict per lane needed rework; (c) the trunk gate stayed green after each merge, or was restored by one revert. The next lanes to add are a third engine lane, then a second presentation lane, the latter only after the bounded shell split.

---

## 7. Integration and verification economics: what must not change

Keep these, and do not let throughput pressure dilute them:
- **2d-gate G3/G4/G6/G7 every merge.** These cover the frozen SHA-256 anchors, golden saves, the determinism grep, and the protected P0 / `wwwroot` paths. They are cheap insurance for P0, historical saves and determinism.
- **A mandatory independent review** for anything touching saves (`Saves/**`, `Phase1/**`), RNG salts, annual pipeline order, calibration or frozen references (AgentWorkflow *Review gates*). **Routine UI and lesson content: one review of the final head, no r2 for nits.** Nits get fixed in the next packet.
- **Save evolution stays additive.** Add a new `IFeatureBlockCodec`, keep the registry fail-closed, and never use a feature flag to change saved simulation state.
- **Unity is out of scope here.** The Legacy40, frozen Reference Future v1, Enlarged80 Rack V2 and Compact30 protections all live in the Unity product, which this plan does not touch. Heavy Unity work stays serialised. **No Windows build** before the owner's exact Scenario One playtest and separate approval (current-milestone).
- **Work Plan approval semantics** (`plan/approve` → `plan/execute` with execution key and fence) and **scenario identity** (manifest hash in the source token) are enforced by the engine. Lanes must not add page-side shortcuts.
- **Sync direction:** feature branches merge **from** the trunk when they need to catch up. They never merge into each other. Fixes go to the originating feature branch and re-merge; never patch them directly on the trunk except as integrator conflict resolution.
- **Docs branches for 2D should be based on the trunk.** The current 2.5D discovery and neon docs branches are based on `main` and appear to "delete" 1,259 lines when compared with the trunk.
- **Rollback:** each feature is a `--no-ff` merge, so `git revert -m 1`. Keep the last owner-played trunk SHA recorded as the fallback.

---

## 8. Pilot (one development week, five working days)

**Minimal first step (about 1–2 h of Manager docs work, no code):**
1. Publish a lane table with 4 path sets (§2.4) and one owner per lane.
2. Give each lane 2–3 pre-approved bounded packets.
3. Write the merge rule: 2d-gate PASS + one approving review of the exact head, then the integrator merges. Saves, RNG and pipeline-order changes still get the mandatory independent review.
4. Start a **short** current-locks file of one row per lane. Archive the 903 KB history instead of extending it.

**Baseline to compare against (from Git, 11-25 → 12-01):** about 32 trunk merges in about 6 days; median tip→merge about 2 h (max about 23 h); about 1.2 review branches per feature branch, plus r2/r3 rounds on some. Owner-side wait for packets and approvals: **UNKNOWN**. The Manager should log it during the pilot as the time from handoff published to next packet dispatched.

| Measure | Success | Failure / stop |
|---|---|---|
| Playable increments merged to the trunk | ≥ baseline rate **and** at least one merge from every lane | Fewer than baseline for 2 consecutive days |
| Overlapping writes outside declared paths | 0 | Any unplanned write to another lane's paths |
| Hot-file conflicts needing rework | ≤ 1 per lane | ≥ 3 total → stop adding lanes; consider the bounded shell split |
| Trunk health | Gate green after each merge, or restored by one revert within a day | Trunk red for more than 1 working day |
| Protected anchors / golden saves / P0 | Unchanged | Any change → immediate revert, G3 review |
| Combined real flow | One owner-played trunk SHA running mark → approve → execute → advance → review, plus save/restart/load/continue | Not reproducible from an exact SHA |
| Manager round-trips per merged feature | Falls versus the pilot log's first day | Rises |
| Owner playtest load | ≤ 1 session per week | More than 1 required |

**Rollback of the pilot itself:** drop the lane table and return to the current packet-by-packet flow. Nothing structural needs undoing, because no branches, refactors or contracts are introduced.

**Effort estimates (assumptions stated, medium confidence):**
- Pilot setup: about 1–2 productive hours of Manager documentation.
- Fullscreen layout rebase and re-gate: about 1–3 h. Assumes conflicts are limited to the tutorial-runner and controls files.
- Bounded shell split (only if triggered): about 4–8 productive hours plus one review. Assumes a mechanical move of `multi.html` sections and `main.js` wiring with no behaviour change, verified by the existing 363-check multi-area smoke and the Edge drive.
- 2.5D A–D: the draft spec itself estimates about 48 productive-hour equivalents. I did not verify that number.

---

## 9. Findings by severity

| # | Severity | Finding | Type |
|---|---|---|---|
| F1 | **High** | Persistent engine/UI/map branches cut across CCF's vertical features and add a second merge layer on the hottest files (§2.3, §4) | Inference from observed file history |
| F2 | **High** | **The canonical milestone and the actual work disagree.** `current-milestone.md` (last reconciled 11-17) names the Unity **Compact30** Scenario One as the first-beta target. Nearly all recent code is the 2D simulator under the 2D roadmap (Playable Milestones 1–10, with Milestone 10 being the "2D Tutorial … Scenario 1"). The owner's "complete Scenario One on the top-down map" is not recorded as accepted scope | Observed docs; **G5 owner decision** |
| F3 | Medium-High | "Integration into main" is not where 2D integration happens. `main` carries no 2D code (trunk is 2,329 ahead). Any plan built on "periodically merge streams to main" is solving the wrong step | Observed |
| F4 | Medium | Most of Manager C and E already exist (fence/token contract, ~40 fenced routes, renderer contract, engine-state tutorial checks, browser-local tutorial persistence). Building a new contract layer would be waste | Observed |
| F5 | Medium | The UI shell is the true serial resource. Any split of UI, map and tutorial needs one shell owner. The fullscreen branch already overlaps tutorial files | Observed |
| F6 | Medium | The coordination ledger (903 KB) is a per-task context tax and a stale-entry hazard | Observed size; impact inferred |
| F7 | Medium | Per-feature ceremony (multiple review rounds, combine records, receipts, roadmap syncs) is the largest controllable cost | Observed counts; time UNKNOWN |
| F8 | Medium | `AnnualPipeline.cs` and `MultiAreaContinuation.cs` changes are semantic (ecological step order). Concurrent engine lanes must declare them and get combined review | Observed hotness; semantics inferred |
| F9 | Low | 2D docs branches based on `main` give misleading diffs against the trunk | Observed |
| F10 | Low | The trunk gate has known accepted non-green items (4 single-area smoke baseline failures; host-NA C7/C8; `p0-isolation` NOT RUN on some records). Faster merging must not turn these into silent waivers | Observed |

**Blockers for this review:** none. **Not verified:** any runtime behaviour, gate durations, test pass counts (I quote recorded counts and gate floors only), reviewer and Manager turnaround, quota, and hardware concurrency. I did not inspect the Unity code beyond its link to the 2D build.

---

## 10. Adopt / trial / defer / reject, and owner decision points

| Suggestion | Decision |
|---|---|
| Manager B: short-lived features → one rolling trunk, stable `main` | **Adopt.** Already in place; make it explicit |
| Path-owned lanes with a pre-approved backlog, merge-on-green + one review | **Trial** (pilot §8) |
| Manager A / owner: three durable stream branches | **Reject** |
| Manager F cadence (sync every 1–2 days, combined check every 2–3 days) | **Reject.** It is slower than the current hourly merges |
| Manager C new versioned contracts | **Reject as new work.** Adopt a one-page index of the existing contracts |
| Manager E tutorial observes engine state | **Adopt.** Already implemented; keep as a review rule |
| Presentation-only feature flag (renderer selector, not saved) | **Trial** with 2.5D step B only |
| Bounded mechanical split of `multi.html`/`main.js` | **Defer.** Only if pilot conflicts trigger it |
| Standing performance lane; 8 concurrent workers | **Reject now** |
| Component versioning / microservices / multiple repos | **Reject** |
| Compact coordination ledger (current-locks table + archive) | **Adopt** (G4 canon change, Manager) |

**Owner decisions needed (the reviewer does not decide these):**
- **D1 (G5):** Is the near-term product target the **2D top-down Scenario One** (2D Milestone 10) or the **Unity Compact30** Scenario One in `current-milestone.md`, or both in parallel? This sets whether the Unity lane runs at all.
- **D2:** Is `main` meant only for canonical docs and release snapshots, with `integration/2d-sim` as the development trunk? If so, write that down.
- **D3 (G4):** Accept "one review of the final head" for routine UI/content work, keeping mandatory independent review for saves, RNG, pipeline and calibration?
- **D4:** Who writes and approves the ecological text for tutorial Chapters 2–4 (research-backed, not invented)?
- **D5:** Approve or reject the 2.5D spec's open questions OQ-01–05 and **vendoring Three.js** (new dependency).
- **D6:** How many lanes may run at once, given real quota and hardware? I recommend 4 + integrator.

---

*Returned to the Overall Manager for owner decision. No policy, branch, lock or source change is authorised by this review.*
