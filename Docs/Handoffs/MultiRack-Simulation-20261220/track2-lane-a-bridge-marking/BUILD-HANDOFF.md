# Track 2 Lane A: Live 3D Marking Bridge (Contract 2), Build Handoff

- Task: track2-lane-a-bridge-marking
- Role: Builder (write role). Claude Opus 5.5 (`claude-opus-5-5`), effort high, fast mode. Worked alone, no subagents.
- Branch: `feat/multi-2d-bridge-live-marking-20261220`, created at `02c216702dbe790448923e3175a1f4c7c76c9d98`
  (this matched `origin/integration/2d-sim` after `git fetch origin`)
- Spec, read only: `origin/docs/track2-3d-marking-tutorial-spec-20261219` at `074ee59f`. I read Spec 02 (the full
  contract), Spec 04 "Lane A", Spec 03 §4, `OWNER-DECISIONS.md` and `00-LIVE-CODEBASE-AUDIT.md`. That branch was not
  edited or merged.
- Date: 2026-12-20
- Status: **done, ready for review. Not merged.** Only the feature branch was pushed.

## Outcome

The Unity bridge now serves the Lane A part of the contract ("contract 2"). A live 3D rack walk can send one Crop Tree,
Habitat Tree, Pending Fell or Clear press at a time. The shared engine accepts or refuses each one, and the reply carries
the engine's resulting marks and the walk's progress. Every new member is optional. A contract-1 client, meaning today's
Unity build or today's page, gets the same behaviour as before. **Nothing in `src/Core/**` changed.** No save format,
save codec, route table, project file or page file changed.

## Changed files

| File | Change |
|---|---|
| `src/Ui/MultiApi.UnityBridge.Live.cs` (new partial) | Contract-2 logic: registration shape checks, walk-mode rules, net progress, the per-walk replay cache, the proposal gate (walk, lease, observe-only, replay), the live-walk rack scope, per-tree engine marks, the `rivalOf` Work Plan reason, and the snapshot's `rivalsOf`, `form`, `candidate` and walk fields. The SDK project compiles `*.cs` by default: `SitkaP1.Ui.csproj` has no `Compile` items and no `EnableDefaultCompileItems=false`, and the new file builds without a project change. |
| `src/Ui/MultiApi.UnityBridge.cs` | `status` adds `liveMarking`/`contract`. `rack-snapshot` appends the contract-2 fields and reads the walk under the same lock. `Proposal`/`ProposalRequest` gain optional `rivalOf`/`requestId`/`walkId`. `ProposalsAsync` adds shape checks, the gate and the cache. `ApplyProposalsLocked` adds the live-walk scope refusal, the `rivalOf` reason, per-result `tree` and reply `progress`. `requestId` is echoed only when it was sent. |
| `src/Ui/MultiApi.Walk.cs` | `WalkRequest` gains optional `walkKind`/`mode`/`objective`. `Walk` keeps its rack, its live settings (null = legacy) and its replay cache. A live walk's reply adds `walkKind`, `mode`, `objective`, an optional `notice` and `progress`, and lists net `changes` while the walk is open. A legacy walk's reply is unchanged. |
| `tests/UnityBridge.Tests/LiveMarkingTests.cs` (new) | 1,762 new checks on fresh MA-1 mixed woodlands (see below). |
| `tests/UnityBridge.Tests/Program.cs` | Two edits, outside lines 1–8. (1) The `Shape` check now expects the old rack and tree keys in their old order, followed by exactly the new contract-2 keys (lines 332–333). (2) One line runs `LiveMarkingTests` before the final total (line 461). |
| `tests/UnityBridge.Tests/README.md` | New "Contract 2" section documenting the members above. |

`Harness.cs` was not touched. The save-byte check reads the harness through reflection, as the existing `WriteSaveV2` helper
does.

## Endpoints and rules (all under `/s/<cap>/api/unity-bridge/`, existing guards unchanged)

- **GET status** → `{ locked, remainingSeconds, liveMarking: true, contract: 2 }`.
- **POST walk** accepts optional `walkKind` (`intro`|`rack`), `mode` (`mark`|`observe`) and `objective`. Objective rules:
  `id` and `title` are required strings of 1–120 characters with no control characters. `targets` and `completeAt` are
  optional, count only `CropTree`/`HabitatTree`/`PendingFell`, and take whole numbers 0–20. Any other member is refused.
  The raw objective may be at most 2 KiB. It is echoed verbatim. A malformed member gives 400 `BadRequest` and no walk.
  - No new member: **legacy** walk, exactly as before.
  - `intro` + `mark`: 409 **`WalkIntroObserveOnly`**. No walk is registered.
  - Mode is `mark` only for `mode:"mark"` on a walk that is not an intro walk. Everything else is `observe` (an intro walk,
    `mode:"observe"`, or a `rack` walk without a mode).
  - `mark` on an approved Work Plan is downgraded to `observe`, and the reply carries a plain-English `notice`.
- **GET walk**: a live walk lists net `changes` while opening or walking and adds `progress` and `objective`. A legacy walk
  still shows `changes: []` until it ends.
- **GET rack-snapshot** appends, after `stumps`: `observeOnly` (true for an observe walk), `walk`, `objective`, `progress`
  and `rivalsOf`.
  - `walk` is `{ walkId, mode, walkKind }` for an opening or walking walk. `mode` and `walkKind` are null for a legacy
    walk, and `walk` itself is null when no walk is open.
  - Each tree appends `form` (`timberQualityClass`, `crownVigor`, `defectNote`) and `candidate` (`crop`, `habitat`). Both
    are null for a snag. The values come from the same marteloscope assessment the Tree tab uses
    (`DisplayCandidates(view, MarteloscopeRules.Assess(MarteloscopeInputsOf(view)))`).
  - `rivalsOf` covers every living Crop Tree in the selected rack, in ordinal order. Each entry is the engine's ranked top
    five (`PlayerCompetitionDiagnostics.Measure(...).TopFive`, the same report `api/multi/competition` returns), given as
    `{ treeId, rank }`.
  - No walk or lease is needed to read the snapshot.
- **POST proposals** accepts optional `requestId` (1–64 characters, no whitespace), `walkId` and a per-item `rivalOf`. The
  checks run in this order, under the bridge lock:
  1. If `walkId` is sent and is not the current walking walk: 409 **`WalkChanged`**. This also covers stale, cancelled,
     returned and expired walks.
  2. An invalid or missing lease: 409 `UnityBridgeLeaseInvalid`, unchanged.
  3. An observe walk (intro, observe, or downgraded): 409 **`WalkObserveOnly`** for every proposal, legacy bodies
     included. Nothing changes.
  4. A known `requestId` with the same body hash (SHA-256 of the parsed request) returns the cached reply with 200, even if
     the fence has moved, and applies nothing. The same `requestId` with a different body gives 409 **`RequestIdReused`**.
  5. Fence check, unchanged. A new `requestId` with a stale fence still gets `PlayerPlanStateStale`.
  6. Items go to the existing engine commands, as before.
- Only completed (200) replies are cached. A walk keeps at most 64 entries, first in first out. The cache lives in the
  `Walk` object and is never saved.
- **Live-walk rack scope (repaired, see "Repair round"):** in a live walk, every item must name a tree of the walk's own
  registered rack. Any other tree, including buffer stems that the snapshot still shows, is refused per item with
  `UnknownTreeId` and "This tree is outside this rack. You can only mark trees in the rack you are walking.". This
  applies to every mark, Clear included, and to contract-1-shaped batches sent while a live walk holds the lease. A
  legacy walk still accepts any exact tree ID in the woodland.
- **`rivalOf`:** an accepted `PendingFell` is recorded in the Work Plan as "Competitor of Rack N · Tree M (marked in 3D)"
  only if the engine ranks it among the top five competitors of the `rivalOf` tree. Otherwise the reason stays "Proposed in
  the 3D view.". `rivalOf` never refuses.
- Every reply adds `progress`: `{ CropTree, HabitatTree, PendingFell, complete }`, counting the walk's **net** changes by
  resulting mark. `complete` is true when every `objective.completeAt` count is met. Each result adds `tree`
  (`cropTree`, `habitatTree`, `pendingFell`, `approvedFell` from the engine after that item), or null for an unknown ID.
- **Unchanged engine rules:** Crop and Habitat still replace each other. `HabitatTreeRetained` is surfaced with the
  engine's own message, word for word. Dead stems are still refused (`UnknownTreeId` for Crop/Habitat, `WorkTreeNotLive`
  for Fell). The bridge still calls only Mark/Unmark/AddPending/RemovePending, so it can never approve, execute or advance
  time. `stumps[].speciesId` is unchanged.

## Tests

Counts are read from the program output, not from the exit code alone.

| | Before (base `02c21670`, coordinator baseline) | After (`HEAD`) |
|---|---|---|
| Stump species section | 65 | 65 |
| Main bridge suite (`PASS … checks` total) | 809 | 809 |
| New live-marking section | — | 1,762 |
| **Total** | **874** | **2,636** |

All 874 old checks still pass. One old check is stricter but has the same count. `Shape` used to require the exact old
key list. It now requires the old keys first, in their old order, followed by exactly the new keys. Without that edit, the
spec's additive snapshot fields would fail this check. No other old check was changed.

The new checks cover:
- `status`.
- Registration: 400 shape refusals that create no walk; intro + mark refused (409 `WalkIntroObserveOnly`); intro, explicit
  observe and rack-without-mode walks registered as observe, refusing all four marks with 409 `WalkObserveOnly` for both
  live and legacy bodies, with no change to the plan revision, the snapshot or the walk's changes.
- A legacy walk: reply keys unchanged, a contract-1 proposal accepted for a tree in another rack, changes still hidden
  while walking.
- A live mark walk with the spec's objective: the objective is echoed and key orders are checked.
- Round trips for Crop, Habitat, the Crop↔Habitat swap, Pending Fell and Clear, with each `tree` checked.
- `HabitatTreeRetained` with the engine's message word for word, and no revision change.
- `rivalOf` reasons: a ranked competitor versus another tree.
- Progress reaching `complete` at 1 · 1 · 2, then dropping back after a Clear. Marking then clearing counts 0.
- Live `GET walk` changes.
- Refusals for an unknown ID, an out-of-rack ID and a dead stump (Crop, Habitat and Fell). A buffer stem can be marked.
- Replay returns an identical reply, applied once, including after the fence moved. A reused id with a new body gives
  409. A new id with a stale fence is refused as stale.
- `walkId` mismatch gives `WalkChanged`. Malformed live bodies give 400. A contract-1 body inside a live walk is accepted.
- Nothing is approved or executed.
- Returned, cancelled and expired walks are refused (`WalkChanged`; the legacy body gets `UnityBridgeLeaseInvalid`).
- Cache bound: with 65 entries the oldest is evicted, the 64 newest are kept, and the next entry evicts the next oldest.
- An approved plan downgrades a mark walk to observe with a notice, refuses marks and leaves the approved plan untouched.
- A 3D-proposed Fell, executed through the page, leaves a stump with `speciesId` and the exact key order.
- `form`/`candidate` equal the Tree tab (`multi/view`) for every living stem in both racks at 40 m buffer, and snags are
  null. Checked at year 0, after marking and after Execute.
- `rivalsOf` equals `api/multi/competition` `topFive` for every living Crop Tree, at the same three points.
- **Save bytes:** two fresh woodlands reach the same state. One makes and clears a Crop mark, a Habitat mark and a Fell
  order through a live walk (6 commits). The other does the same through the 2D page routes (6 commits). Their Save v3
  bytes (`CaptureSaveBytes`, the method the Save route calls, with the same label and generation, captured within the same
  UTC second) are byte-identical. A control check shows that one extra kept mark changes the bytes.

**Fault checks:** I injected each fault below into a temporary build and reverted it. Each one made the suite fail with a
named check:
- observe check removed;
- replay cache removed;
- capacity 65;
- intro + mark allowed;
- rack scope removed;
- `walkId` check weakened;
- approved downgrade removed;
- `rivalOf` reason removed;
- progress counted by the before mark;
- `crownVigor` taken from the quality field;
- body hash ignored;
- `tree.habitatTree` forced false;
- `rivalsOf` order reversed;
- legacy changes shown while walking;
- live changes hidden while walking.

## Commands and results (from `Tools/MultiRackSitkaP1Lab`, SDK 8.0.134 via `global.json` 8.0.133 latestPatch)

```
sha256sum .p0ref/SitkaLab.Core.dll   # 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3 (copied, untracked, unchanged)
dotnet build MultiRackSitkaP1Lab.sln -c Release                       # 0 Warning(s), 0 Error(s)
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release                      # 0 Warning(s), 0 Error(s)
dotnet build tests/UnityBridge.Tests/UnityBridge.Tests.csproj -c Release   # 0 Warning(s), 0 Error(s)
dotnet run --no-build -c Release --project tests/UnityBridge.Tests    # exit 0; PASS … (65 checks); PASS live … (1762 checks); PASS 809 checks
git diff --check 02c21670..HEAD                                       # clean
git diff --name-only 02c21670..HEAD                                   # only the fence files listed above + this folder
```

The bridge tests drive `PlayerApi` in process with an OS-assigned loopback port (`TcpListener` port 0). No fixed port
was bound, and no process was started or stopped apart from the dotnet build and test runs. I did not run Core.Tests,
because `src/Core/**` did not change. As the task packet instructed, I also skipped the browser/WebGL tests, the node
tests, Phase1.Save.Tests, selftest and the 2D gate.

## Spec deviations and interpretations (for the reviewer)

There are no route, JSON shape or code deviations. These choices fill gaps that the spec leaves open:

1. **Out-of-rack refusal (owner packet requirement; not in the spec). Revised in the repair round.** The refusal uses
   the existing code `UnknownTreeId`, with the reason "This tree is outside this rack. You can only mark trees in the rack
   you are walking.". I did not add a new code because that would change the contract. The scope is now **the walk's
   registered rack only**. Buffer stems from a neighbouring rack stay visible in the snapshot but are refused, so marks in
   another rack can never edit that rack or fill the Rack 1 objective (Decision 4). The first build allowed buffer
   stems, and the review found this lets Rack 2 complete the Rack 1 objective (B1). It applies to live walks only, so
   legacy walks keep their old "anywhere in the woodland" rule. Lane C note: Unity should not offer marking on a stem
   whose snapshot entry has `inBuffer: true` during a live walk. If it does, the server refuses the press, and Spec 03's
   `UnknownTreeId` toast ("Only living trees in this woodland can be marked.") would be inaccurate wording there, so
   Lane C may prefer the server `reason`.
2. **A rack walk without `mode`, or any walk with only an objective, is observe.** This fails closed, following Spec 02
   §2: "mark when the page asks for it … else observe". A request is legacy only when it has none of the three new members.
3. **`walk.mode`/`walk.walkKind` are null for a legacy or plain-lease walk.** No new mode value was invented.
4. **The downgrade `notice` is a plain sentence string.** The spec names the member but not its shape, so no new code was
   invented.
5. **`progress.complete` uses `objective.completeAt` only.** Without `completeAt` it is false.
6. **Proposal replies always carry `progress` and per-result `tree`, including contract-1 requests.** Both are additive.
   `requestId` is echoed only when sent.
7. **Order of proposal checks:** walk identity, then lease, then observe-only, then replay, then fence. A cached reply
   therefore needs a valid lease. The lease secret is also part of the body hash.
8. **`Shape` test edit** (described under Tests). This is the only change to an old assertion.

## Not verified

- **No Unity live walk.** This lane ran no Unity, desktop launcher, Windows package or browser. The Lane C client and
  Lane D page have not exercised contract 2 end to end.
- No loopback HTTP smoke test over a real socket was run. The tests drive the real route handlers in process, as the
  existing suite does.
- Runtime latency of live presses (Spec 02 LM-4) was not measured. That belongs to the Lane C gate.
- Spec 04's `node tests/quick-mark/quick-mark-api.mjs`, `node --test tests/walk-rack/walk.test.mjs` and the 2D gate were
  not run, because the task packet said to skip them.

## Repair round (review `ead0d0b4`, NEEDS CHANGES: B1, B2)

Repaired on top of `b6e77259`. The fence and acceptance commands are the same as the original brief. The repair
changed three source and test files: `src/Ui/MultiApi.UnityBridge.Live.cs`, `src/Ui/MultiApi.UnityBridge.cs` and
`tests/UnityBridge.Tests/LiveMarkingTests.cs`. It also updated `tests/UnityBridge.Tests/README.md`, this handoff and
the routing ledger.

### B1 — Rack 2 marks could complete the Rack 1 objective

- **Cause:** `OutsideLiveWalk` accepted stems from another rack inside the 25 m buffer. On the Scenario 1 starter, that
  buffer covers every living Rack 2 stem.
- **Fix:** `OutsideLiveWalkRack` (`MultiApi.UnityBridge.Live.cs`) refuses any tree whose area is not the walk's
  registered rack, whenever the walk is live.
  - The check sits in `ApplyProposalsLocked`, before any engine command. A refused item therefore makes no engine call,
    bumps no fence or revision, records no walk change and adds no progress.
  - Because it runs per item, it also covers Clear and contract-1-shaped batches sent while the live walk holds the
    lease.
  - Legacy registrations are untouched.
- **Tests:**
  - The old "buffer stem can be marked" assertion in the main walk is replaced by a refusal assertion that checks the
    code and the unchanged `tree`.
  - New `CheckRackScope` follows the reviewer's repro. On a fresh harness it sets up `woodland/new`
    `scenario-1-replica` (Economy off) and checks that every living Rack 2 stem is in Rack 1's buffer.
  - It then registers rack 0 with `walkKind: "rack"`, `mode: "mark"` and the `s1-walk-mark` objective, and sends
    Rack 2 Crop, Habitat, two Pending Fells and a Clear (that stem already had a Crop mark from Management). Each is
    refused with `UnknownTreeId` and "outside this rack", with an unchanged fence and zero progress.
  - The same five presses as one contract-1 batch are all refused.
  - Afterwards these are all unchanged: the Rack 2 marks in the snapshot, the session fence, `GET walk` changes (empty)
    and progress (0 · 0 · 0, not complete). The Management Crop mark remains.
  - Controls: a Rack 1 stem is accepted in the same walk, and a legacy walk still accepts a Rack 2 buffer stem.
- **Reproduced on `b6e77259`'s server code:** the new tests were built against the unchanged server. The main walk
  failed at `buffer stem of another rack refused in a live walk`. With the scope test run first, it failed at
  `Rack 2 CropTree refused in a Rack 1 walk`. For this run only, one message substring was loosened, because the reason
  text also changed. That loosening was then restored.
- **Fixed:** after the change, every section passes (below).

### B2 — the request-reuse test could pass while the server ignored proposal contents

- **Fix (tests only):** I kept the existing case and added a same-fence conflict after the first replay. It sends the
  same `requestId`, walk, lease, the first press's original fence (`Previous(firstPress)`) and the same tree, and
  changes **only the mark** (HabitatTree → CropTree). It asserts:
  - 409 `RequestIdReused`;
  - an unchanged current fence;
  - the tree still Habitat and not Crop;
  - that replaying the original request afterwards still returns the byte-identical reply with an unchanged fence.
- **Reproduced and caught:** I injected the reviewer's fault (`RequestHash` serialising
  `request with { Proposals = [] }`). The suite then failed at the new check (`LiveMarkingTests.cs` line 232:
  `unity-bridge/proposals expected 409, got 200`). The fault was reverted: a grep confirms the injected text is gone, and
  the clean build passes.

### Counts and commands after the repair (rerun after the last commit)

| | Checks |
|---|---|
| Stump species (old) | 65 |
| Main bridge suite (old) | 809 |
| Live marking (new) | 1,778 (was 1,762: net +16 from the `CheckRackScope` and B2 checks, after the buffer-acceptance check became a refusal check) |
| **Total** | **2,652** |

All three Release builds: 0 warnings, 0 errors. `dotnet run --no-build -c Release --project tests/UnityBridge.Tests`
exits 0 and prints every section as PASS. Core was not touched.
