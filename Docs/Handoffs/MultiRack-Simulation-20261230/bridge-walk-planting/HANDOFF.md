# Build A · Draft planting in the 3D walk

Implemented locally on `feat/multi-2d-bridge-walk-planting-20261230`. Review and publication remain with the coordinator.

- Base and fetched `origin/integration/2d-sim` at start were `76406e9ec7da8edaf12910ae91683c22186ccd91`. The branch started clean.
- Project instructions at `95ea0e119a23ceb75873c8216a9a34896a211e9b`. The packet assigned one writer. The 3D cleanup ref read from Git was `5b378e3ed1b0697d488487e5afb3dfbf6b6ffaab`.
- Initial regression tests at `6f9af05f03dc5b0f685bc247934e9657b79ee567`. Implementation and final tests at `56c1d4f7241479fd59483081ffc3130ec2a98728`. Only documentation follows that code commit.
- Scope is the 2D server, bridge tests and contract. No Unity, Stand Map UI, Scenario 1 rules, engine, save schema, random draws, assets or packages changed.

## What changed

`MultiApi.UnityBridge.cs` advertises Undo and adds the rack orders to the existing snapshot. `MultiApi.UnityBridge.Planting.cs` projects the engine's pending and approved lists from that same snapshot and checks removals before calling `RemovePlanting`. `MultiApi.Walk.cs` gives the existing walk list a typed entry so it can forget a successful removal by ID. The walk reply keeps its existing field order and omits the list when empty. Only the engine edits the Work Plan.

## Contract 2 for the Unity builder

Use the existing session URL, Origin and JSON headers described in the [bridge README](../../../../Tools/MultiRackSitkaP1Lab/tests/UnityBridge.Tests/README.md). All paths below start at `api/unity-bridge/`. No proposed field was renamed.

1. Gate the free-play planting tool on **both** flags from `GET status`. Older servers can reject the entire batch. Keep marking available independently. Only a writable walk should offer edits.
2. On entering a rack, read `GET rack-snapshot?rack=0` with the chosen rack index. Draw planned saplings from `kind: "Plant"` using the existing metre conversion. The list includes Stand Map and prior walk orders in this rack, excludes the buffer and is empty when there are none. Treat an absent list as empty. A Shelter or SpotClear has its own ID and a null species. No SpotClear creation via this bridge.
3. Post a Plant and keep the returned `orderId` and `areaId` in this walk's Undo history. Read `planting.results` and its own counts. Top-level results and counts refer to marks. A mixed batch runs marks first, then planting entries in order. Never infer Undo permission from a snapshot.
4. Send Remove with the saved ID and the latest fence. Use a separate request type to omit species and coordinates. Update the displayed draft and Undo history only on an accepted result. Remove affects one order at a time, so undo a shelter before its plant. Leaving a shelter without a target can block execution when the engine revalidates the batch. The server enforces walk ownership, while the client chooses the most recent action.
5. On a lost response retry the identical request with its original fence and request ID. The walk retains the last 64 completed replies by request ID. On stale state read again before submitting a fresh request. Reacquiring an expired lease starts a fresh walk. Approval and execution stay on the Stand Map. The existing engine restores saved approvals as pending drafts requiring fresh approval.

### Example from the HTTP run

The examples use the actual field names, casing and values with a symbolic lease. The request examples use JavaScript variables for the walk ID, lease and complete server fence. Copy the full returned fence each time, including its source.

```json
{
  "locked": false,
  "remainingSeconds": 0,
  "liveMarking": true,
  "contract": 2,
  "walkPreferences": true,
  "draftPlantingRemoval": true,
  "draftPlanting": true
}
```

```js
// POST walk, then POST lock with {}. The two calls return walkId and leaseId respectively.
const registration = { rackIndex: 0, fence: snapshot.fence, walkKind: "rack", mode: "mark" }

// POST proposals, then read the response as added.
const add = {
  leaseId, walkId, requestId: "plant-1", fence: snapshot.fence,
  planting: [{ kind: "Plant", areaId: "MA-A", speciesId: "sessile-oak", xM: 3.75, zM: 3.75 }]
}

// POST proposals for Undo
const undo = {
  leaseId, walkId, requestId: "remove-1", fence: added.fence,
  planting: [{ kind: "Remove", areaId: "MA-A", orderId: added.planting.results[0].orderId }]
}
```

The `planting` member from the add reply and the `plannedPlanting` member from the next rack snapshot follow. After approval only the state changes to `"approved"`. Execution clears the planned list and the living planted juvenile appears in `plantedSaplings`.

```json
{
  "planting": {
    "accepted": 1,
    "rejected": 0,
    "results": [
      {
        "kind": "Plant",
        "areaId": "MA-A",
        "speciesId": "sessile-oak",
        "xM": 3.75,
        "zM": 3.75,
        "accepted": true,
        "code": "Accepted",
        "reason": "Added a draft planting.",
        "orderId": "P2W0001"
      }
    ]
  }
}
```

```json
{
  "plannedPlanting": [
    {
      "orderId": "P2W0001",
      "kind": "Plant",
      "areaId": "MA-A",
      "speciesId": "sessile-oak",
      "xM": 3.75,
      "zM": 3.75,
      "state": "pending"
    }
  ]
}
```

Full HTTP 200 Undo reply with the session ID replaced by a placeholder.

```json
{
  "requestId": "remove-1",
  "fence": {
    "sessionId": "<sessionId>",
    "source": {
      "domain": "MultiAreaSitkaExperimentV1",
      "experimentId": "mad-ma1-mixed-demo-v1",
      "manifestContentHash": "6f99d06d19951988c5cb0e51905d85a2f5b6978a8090dbdd8913fb1d76d0c607",
      "areaIds": "MA-A,MA-B",
      "ecologicalYear": 0,
      "annualRevision": 0,
      "workRevision": 0,
      "rngModelVersion": 1,
      "growthModelVersion": 2,
      "p1AlgorithmVersion": "p1-f0-adult-sitka-30m-v1",
      "areaModelVersion": "ma1-connected-woodland-stage4-adult-mortality-v1+regeneration-v1+species-v1",
      "actionEligibleDbhThresholdMm": 170
    },
    "planStateRevision": 2
  },
  "accepted": 0,
  "rejected": 0,
  "results": [],
  "progress": {
    "CropTree": 0,
    "HabitatTree": 0,
    "PendingFell": 0,
    "complete": false
  },
  "planting": {
    "accepted": 1,
    "rejected": 0,
    "results": [
      {
        "kind": "Remove",
        "areaId": "MA-A",
        "speciesId": "sessile-oak",
        "xM": 3.75,
        "zM": 3.75,
        "accepted": true,
        "code": "Accepted",
        "reason": "Removed the draft order.",
        "orderId": "P2W0001"
      }
    ]
  }
}
```

### Refusals

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `BadRequest` | Invalid entry rejects the whole batch. Remove needs the rack's areaId and an orderId of 1–64 characters without whitespace or control characters. Omit coordinates and species. |
| 409 | `WalkChanged` | The named walk is no longer walking. This check comes first, so an expired named walk can report this code. |
| 409 | `UnityBridgeLeaseInvalid` | The lease is missing, expired or wrong. Expiry mid-batch can also be an item refusal after other edits. |
| 409 | `WalkObserveOnly` | Observe walk, including one downgraded because of approval. |
| 409 | `RequestIdReused` | The same request ID has a different body. |
| 409 | `PlayerPlanStateStale` | The plan revision has moved. Session and source mismatches return `PlayerSessionMismatch` and `PlayerSourceStale`. |
| 200 | `UnknownWorkOrder` | There is no draft planting order with this ID. |
| 200 | `OutsideWalkRack` | You can only remove a draft in the rack you are walking. The supplied rack must match the order and any registered rack. |
| 200 | `PlantingNotFromWalk` | This walk did not add that order. Remove it on the Stand Map. |
| 200 | `WorkPlanAlreadyApproved` | Cancel the approved Work Plan before editing. A plain lease reaches this check. |

409 returns matching `error` and `refusal` objects with `code` and `message`. A 200 response may contain refused entries. Here is one such `planting.results` entry. Match it by list position.

```json
{
  "kind": "Remove",
  "areaId": "MA-A",
  "speciesId": null,
  "xM": null,
  "zM": null,
  "accepted": false,
  "code": "PlantingNotFromWalk",
  "reason": "This walk did not add that order. Remove it on the Stand Map.",
  "orderId": null
}
```

## Verification

From `Tools/MultiRackSitkaP1Lab`, SDK 8.0.133 and Node 22.22.1, with temporary storage and XDG data outside the repository. The missing local reference was supplied as a read-only verified copy. SHA-256 stayed `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. No pin rebuild. Disk preflight used the packet's 10 GB floor with no reclamation.

```sh
for project in tests/UnityBridge.Tests tests/Core.Tests tests/Phase1.Save.Tests; do
  dotnet build "$project" -c Release --disable-build-servers
  dotnet run --no-build -c Release --project "$project"
done
node tests/quick-mark/quick-mark-api.mjs
node --test $(find tests -name '*.test.mjs' | sort)
dotnet build src/Ui -c Debug --disable-build-servers
bash tests/ui-smoke-multiarea.sh "$evidence/ui-smoke-multiarea"
bash tests/ui-smoke.sh "$evidence/ui-smoke"
```

Use a fresh external evidence directory per run. Results below include all groups of the runners, with no filters.

| Gate | Base | Final code |
|---|---:|---:|
| Release builds for all three runners and Debug UI | 0 warnings, 0 errors | 0 warnings, 0 errors |
| UnityBridge checks | 68,581 passed | 68,661 passed |
| Core | 656/656 | 656/656 |
| Phase1.Save | 155/155 | 155/155 |
| Quick-Mark API | 2 passed, stopped at first failure | 2 passed, same failure |
| Node, 61 script files | 316 passed, 2 failed, 1 skipped | 316 passed, 2 failed, 1 skipped |
| HTTP multi-rack smoke | 308 passed, 1 failed | 308 passed, 1 failed |
| HTTP single-rack smoke | 287/287 | 287/287 |

The bridge total sums the independent harness counts. The 3,407 draft planting checks already include 3,272 light checks. The final 845 line covers just the original general harness. Live marking passed 1,802 checks both times.

Unchanged failures outside the bridge scope were left in place.

- Quick-Mark stops at `quick-mark-api.mjs:90` comparing trees carrying different `isHabitatCandidate` fields. The two logs match after removing the random port line. Later checks in that script were not reached.
- The script runner fails the Stage 1 and 2 wording comparison in `mark-wording.test.mjs` and the missing `--plan-overlay-bg` rule assertion in `theme.test.mjs`. Its skip is the supplied Cut corners originals check.
- Multi-rack smoke fails J99. The page witness cannot import `prefetchBasePacks` from its adapter. That page sequence remains unverified.

`WalkPlantingTests.cs` adds 80 checks to the planting group. They cover successful removal, unchanged replay and changed-body conflict, invalid shapes, fence, lease and walk refusals, approval, forged rack IDs, other racks, unknown IDs, Stand Map and previous-walk ownership, separate shelter Undo, return counts, re-entry and execution. The save test closes the original harness and opens a fresh one on the same disposable slots. It checks both pending and approved saves. Only the expected additive key lists changed in the existing live marking and regeneration tests. `DraftPlantingTests.cs` is unchanged.

**Regression proof.** With the tests built against the unchanged base server, `dotnet run --no-build -c Release --project tests/UnityBridge.Tests -- --planting` failed at the stale Remove. The base returned 400 BadRequest for unmapped `orderId` instead of reaching 409 PlayerPlanStateStale. The implemented server passes that check.

**Live HTTP.** A Release server on private loopback port 37249 with a scratch fixture and `--multi-experiment=ma-1-mixed` answered all 11 calls with 200. Status, snapshot, registration, lock, Plant, snapshot, Remove, replay, snapshot, unlock and return showed order P2W0001 pending and then absent. Revision 0 → 1 → 2 stayed at 2 on replay, with both removal responses byte-identical at 925 bytes. No planted sapling or walk addition remained. A second run showed Stand Map SpotClear and three refused removals with no revision change. Servers exited cleanly.

Ten responses from a separate older-client sequence matched the base byte for byte after normalizing session and walk IDs and removing the two additive fields. These included status, two snapshots, registration, Plant, mark, Shelter, walking summary, unlock and return. The random lock reply was excluded.

**Evidence and limits.** Scratch folder `bridge-walk-planting-20261230` contains `base/`, `red.log`, `final/`, redacted exchanges under `final/smoke/` and `final/extra/smoke/`, and `old-check/` and `new-check/` wire samples. The walk was driven through HTTP and the in-process harness. Unity input, rendering, browser play, real player saves, independent review and integration were outside this build. No push or merge.
