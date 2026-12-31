# Local Unity bridge

Server work on `feat/multi-2d-unity-bridge-api-20261216` from `origin/integration/2d-sim` at
`93706cd53c87ca92263ccd4f9dbea2d29a33f069`. The bridge shares the 2D process and its live woodland.

## Example session

Use the server's printed `http://127.0.0.1:<port>/s/<token>/` as `page`. Every endpoint is under
`/s/<token>/api/unity-bridge/`. Every POST requires `Content-Type: application/json` and
`Origin: http://127.0.0.1:<port>` with the actual listener port and no trailing slash, including from Unity.
Keep both the URL token and the lease private.

This JavaScript example uses the initial MA-1 woodland and changes one Crop Tree mark. It sends the actual fence unchanged.

```js
async function bridge(page) {
  const url = new URL("api/unity-bridge/", page)
  async function call(path, body) {
    const response = await fetch(new URL(path, url), body === undefined ? {} : {
      method: "POST", headers: { Origin: url.origin, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    })
    const data = await response.json()
    if (!response.ok) throw Error(data.error.message)
    return data
  }

  const { leaseId } = await call("lock", {})
  try {
    console.log(await call("status")) // { locked: true, remainingSeconds: 60 }
    const rack = await call("rack-snapshot?rack=0&bufferM=25")
    await call("lock", { leaseId }) // heartbeat
    return await call("proposals", {
      leaseId, fence: rack.fence, proposals: [{ treeId: "MA-A-001", mark: "CropTree" }]
    })
  } finally {
    await call("unlock", { leaseId }) // { locked: false, remainingSeconds: 0 }
  }
}
```

- **GET rack-snapshot** returns `stand`, `rack`, `bufferM`, `fence`, `workPlanApproved` and `trees`. Rack indices start at zero.
  The example returned MA-A and 198 trees. X increases east and Z north in local metres, Y is zero.
  The experiment origin stays fixed across racks. MA-1 spans X 2–90 and Z 0–44. Bounds use
  `minXM/minZM/maxXM/maxZM`. Buffer distance is inclusive from the selected polygon to other stem centres,
  defaults to 25 m and clamps to 0–40 m. Invalid inputs return 400.
  Each tree includes `treeId`, `areaId`, `rackIndex`, `inBuffer`, `xM/yM/zM`, `speciesId`, `heightM`,
  `dbhCm`, `crownRadiusM`, `isLiving`, `cropTree`, `habitatTree`, `pendingFell`
  and `approvedFell`. Approving a plan moves its orders from `pendingFell` to `approvedFell`. While
  `workPlanApproved` is true every proposal is refused, so show the marks read-only. Core supplies initial
  posture when decay is off and active standing records when on. Stumps and fallen stems are excluded.
  Pending Prune orders are not in the snapshot. Natural regeneration is in `regeneration` (below).
- **stumps** is an optional array after `plantedSaplings` for harvested stems in the same rack and buffer.
  Each entry carries `treeId`, `areaId`, `rackIndex`, `inBuffer`, `xM/yM/zM`, `dbhCm`, `fellYear` and
  `speciesId`. `speciesId` (appended last) comes from the same Core species map as `trees`, so it uses the same
  IDs (`sitka-spruce`, `sessile-oak`, `beech`, and `scots-pine`, `downy-birch` or `common-alder` where those
  species exist); a tree missing from the map is `sitka-spruce`. It survives Save v3 and Save v2 reloads.
  Treat a missing array as empty, and a missing `speciesId` (older servers) as Sitka spruce. These markers
  cannot be selected or marked.
- **plantedSaplings** (additive, after `trees`; empty when nothing is planted) lists each living planted
  juvenile not yet promoted to an adult tree, in the selected rack and the same edge buffer as `trees`.
  Each item has `id` (Core juvenile ID), `species` (`SessileOak`, `EuropeanBeech`, `ScotsPine`, `DownyBirch`
  or `CommonAlder`; `SitkaSpruce` is reserved, because the engine refuses to plant Sitka spruce),
  `xM`, `zM`, `heightM`, `hasShelter` and `shelterActive`. Core sets the 8-year shelter expiry; an expired
  shelter keeps `hasShelter` true with `shelterActive` false. Pending planting orders
  are not listed. A reader must skip a `species` it does not know: a species added to the engine later arrives
  under its engine ID rather than being left out. Every earlier field keeps its name, order and value.
- **POST lock** returns a random 256-bit `leaseId`, `expiresAtUtc`, `expiresInSeconds` (60) and
  `heartbeatSeconds` (15). Renew every 15 seconds. The server measures elapsed time monotonically.
  **GET status** exposes only lock state and seconds left. **POST unlock** requires the current ID.
  Another holder, a wrong or expired ID, or an in-flight writer gives 409. After expiry acquire again
  and reread. While held, reads continue. Other writes, including saves and survey changes, return
  409 with matching `error` and `refusal` objects. Survey inspection blocks bridge POSTs.
- **POST proposals** accepts exact tree IDs anywhere in the current woodland. Bad JSON shape, missing fields,
  duplicate or unknown members, unsupported marks and empty lists return 400. A wrong lease or stale
  session, source or plan revision returns 409 without edits. A valid batch returns 200 with
  `accepted`, `rejected`, `results` and the next `fence`. Check each result's `accepted`, `code` and `reason`.
  All occurrences of a repeated ID are rejected. `CropTree` and `HabitatTree` can replace each other.
  `PendingFell` never removes protection. `ClearMark` removes the current designation or pending Fell.
  An approved plan blocks every item. The bridge cannot approve, execute or advance time.
  If a lease expires between commands, earlier successes stand and no further commands run.
- The limit is **16,384 UTF-8 bytes** (413 above it). A compact 150-item request with 64-digit IDs and
  HabitatTree marks took 15,509 bytes on MA-1 mixed. Measure the encoded body including the fence.
  Split larger sets under one lease and use each reply's fence for the next batch.

- **regeneration** (additive in `rack-snapshot`) is a copy of what the engine holds about young
  trees and the forest floor. It changes no rule and estimates nothing.
  - `gridCellM`: ground cell size (2.5).
  - `cells`: every ground cell of the walked rack only, no buffer. A cell belongs to the rack that contains its
    centre. Each has `column`, `row`, `centreXM`, `centreZM`, `light` (the engine's Modelled Light Index of the
    canopy as it is now, not a measured light percentage), `bramble` and `bracken` (cover 0 to 1) and `bands`.
  - `bands`: each natural Sitka spruce, Sessile oak and European beech band separately, never merged or summed:
    `speciesId` (engine IDs, as in `trees`), `heightM`, `establishYear`, `originYear`, `abundance` (an abstract
    amount, not a stem count), `represented` (false for the species' tiny remainder band), and
    `expectedBrowsedFraction` with `browseAssessmentYear`, both null until the engine has assessed the band.
  - `naturalPlants`: living natural Scots pine, Downy birch and Common alder, in the rack and the same edge buffer
    as `trees`: `id`, `speciesId`, `rackIndex`, `inBuffer`, `xM`, `zM`, `heightM`, `establishYear`. None of them is
    in `plantedSaplings`. Null on the built-in stands, where the engine has no such plants to report; an empty list
    elsewhere means there are none.
  - Null always means "the engine has no value", never zero.
  - **Limits.** One snapshot has no recent height gain, so it cannot show that a band is growing or stalled.
    Merged bands blur age. **A band or plant missing from a later snapshot has not necessarily died**: becoming a
    tree also removes it, and one new tree takes matching bands of neighbouring cells with it.

## Contract 2: live 3D marking (additive)

Every member below is optional. A request without them behaves exactly as contract 1 above.
Checks: `LiveMarkingTests.cs`. Spec: `specs/interactive-3d-marking-tutorial-v1/02-…` §2–§3.

- **GET status** adds `liveMarking: true` and `contract: 2`.
- **POST walk** accepts `walkKind` (`intro`|`rack`), `mode` (`mark`|`observe`) and `objective`
  (`id`, `title` 1–120 characters; optional `targets`/`completeAt` counts of `CropTree`,
  `HabitatTree`, `PendingFell`, 0–20; at most 2 KiB; echoed verbatim). With none of them the walk is
  legacy. `intro` + `mark` is refused with 409 `WalkIntroObserveOnly`. A walk marks only when it asks
  for `mark`, is not `intro` and the Work Plan is not approved; an approved plan gives `mode: "observe"`
  and a `notice`. Otherwise the mode is `observe`. A live walk's reply and **GET walk** add `walkKind`,
  `mode`, `objective`, `progress` and list net `changes` while the walk is open.
- **GET rack-snapshot** appends `observeOnly`, `walk` (`walkId`, `mode`, `walkKind`; `mode` and
  `walkKind` are null for a legacy walk; null with no opening or walking walk), `objective`,
  `progress` and `rivalsOf` after `stumps`, and `form` (`timberQualityClass`, `crownVigor`,
  `defectNote`) and `candidate` (`crop`, `habitat`) after `approvedFell` on each tree (null for a snag).
  They are the Tree tab's values. `rivalsOf` maps each living Crop Tree of the selected rack to the
  engine's ranked top-five competitors (`treeId`, `rank`), as in `api/multi/competition`.
- **POST proposals** accepts `requestId` (1–64 characters), `walkId` and per-item `rivalOf`.
  A `walkId` that is not the current walking walk gives 409 `WalkChanged`. An observe walk refuses
  every proposal with 409 `WalkObserveOnly` and changes nothing. The last 64 successful replies of a
  walk are kept by `requestId`: the same request returns the identical reply (200, applied once, even
  after the fence moved); the same `requestId` with a different body gives 409 `RequestIdReused`.
  In a live walk every mark (Clear and contract-1 batches included) must name a tree of the walk's
  own rack; any other tree, buffer stems shown in the snapshot included, is refused per item
  (`UnknownTreeId`) and changes nothing. A legacy walk still accepts any tree in the woodland. A `PendingFell` whose `rivalOf` Crop Tree ranks it in its top five is recorded as
  "Competitor of Rack N · Tree M (marked in 3D)". Every reply adds `progress` (net changes by
  resulting mark) and each mark result adds `tree` (the engine's resulting marks; null for an unknown ID).
  `requestId` is echoed first when sent.

## Contract 2 rack map figures

**GET rack-map-summary** takes no parameters. It appends `hud` after `stand`, `fence`, `workPlanApproved` and
`racks`. Reading it leaves the walk and lease alone. Older servers can omit `hud`. Treat missing or null
values as unavailable. A numeric zero is a known reading.

`hud.racks` follows the same order as the top-level `racks`. Each entry has these fields.

| Field | Meaning |
|---|---|
| `index`, `areaId` | Zero-based rack index and the matching Stand Map area ID. |
| `deadwoodLogCount` | Without decay, the Stand Map's count of all canopy deadwood records (`fallenDeadwoodCount`). With decay, the area's active fallen stems (`summary.fallenCount`), excluding standing snags and fully decayed stems. |
| `deadwoodVolumeM3` | Remaining volume in cubic metres of **both standing and fallen** active deadwood (`summary.totalVolumeM3`). |
| `areaM2` | Engine polygon area of this rack in square metres (`canopy.polygonAreaM2`). |

With decay off, volume and area are null. Show the log count. With decay on, the client can divide
volume by the area expressed in hectares to show m³/ha. If the tracked summary for an area is missing,
all three readings for that rack are null.

`hud.economy` covers the whole woodland. It is null when Money is off or the server cannot read balances
for the same session, source and plan revision. Pending work does not change the committed balances.

| Field | Meaning |
|---|---|
| `cashBalanceCents` | Current cash balance in euro cents. |
| `cashBalanceDisplay` | Stand Map text for that balance, for example `€11,991.00`. |
| `remainingLandownerMinutes` | Minutes left from this year's Landowner Hours allowance after work already done. |
| `remainingLandownerHoursDisplay` | Stand Map API text for the remaining time, for example `39.8 hrs (2388 min)`. The page shows `landownerHoursDisplay` instead, for example `39.8 / 40 hrs`. |

From the lab directory, run `dotnet run -c Release --project tests/UnityBridge.Tests -- --hud` for the
focused checks. They also run with `--bridge` and in the full suite.

## Contract 2 planting and Undo

Check both `draftPlanting` and `draftPlantingRemoval` on **GET status** before showing the planting tool.
An absent flag means unsupported. Marking can continue independently. Approval and execution stay on the Stand Map.

**POST proposals** accepts an optional `planting` list. Marks run first, followed by planting entries in order.
Omit `proposals` for a planting-only request. Coordinates use metres in the snapshot frame.
Each row shows one entry in the list.

| Action | Entry |
|---|---|
| Add a plant | `{ "kind": "Plant", "areaId": "MA-A", "speciesId": "sessile-oak", "xM": 3.75, "zM": 3.75 }` |
| Add a shelter | `{ "kind": "Shelter", "areaId": "MA-A", "xM": 3.75, "zM": 3.75 }` |
| Undo an addition | `{ "kind": "Remove", "areaId": "MA-A", "orderId": "P2W0001" }` |

For Undo send a separate request using the returned ID. Use a dedicated Remove entry type so the JSON writer
omits coordinates and species. Supply the current lease, walk ID, latest fence and a new request ID.
For a lost reply repeat the same body including the original fence and request ID.

Top-level counts and results are for marks. Read `planting.accepted`, `planting.rejected` and
`planting.results` separately. Here is the full `planting` member for a successful Remove.

```json
{
  "accepted": 1, "rejected": 0,
  "results": [
    { "kind": "Remove", "areaId": "MA-A", "speciesId": "sessile-oak", "xM": 3.75, "zM": 3.75,
      "accepted": true, "code": "Accepted", "reason": "Removed the draft order.", "orderId": "P2W0001" }
  ]
}
```

- A malformed entry rejects the whole request with 400. The normal lease, walk, observe, replay and fence checks apply.
- Check every result on 200. Remove can refuse with `UnknownWorkOrder`, `OutsideWalkRack`, `PlantingNotFromWalk`
  or `WorkPlanAlreadyApproved`. A refused Remove has null `speciesId`, `xM`, `zM` and `orderId`. Keep the draft and read `reason`.
- **GET walk** on a live walk includes `planting` only while it has surviving additions. An accepted Remove takes
  just that order out of the list. Undo a shelter separately before its plant.
- **GET rack-snapshot** appends `plannedPlanting` for the requested rack only, without buffer orders. It includes
  Stand Map and earlier walk orders. Each has `orderId`, `kind` (Plant, Shelter or SpotClear), `areaId`, `speciesId`
  (null for non-plants), `xM`, `zM` and `state` (pending or approved). Draw draft saplings only for Plant.
  Use an empty list if absent. After execution, living planted juveniles appear in `plantedSaplings` alone.
  A snapshot conveys no permission to undo an earlier walk's orders.

## Verification

From the lab folder with a temporary DOTNET_ROOT exposing only SDK 8.0.133 and the verified P0 reference, run

```sh
dotnet --version
sha256sum .p0ref/SitkaLab.Core.dll
dotnet clean tests/UnityBridge.Tests/UnityBridge.Tests.csproj -c Release
dotnet clean src/Ui/SitkaP1.Ui.csproj -c Release
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
dotnet build tests/UnityBridge.Tests/UnityBridge.Tests.csproj -c Release
dotnet run --no-build -c Release --project tests/UnityBridge.Tests
node tests/quick-mark/quick-mark-api.mjs
```

The numbers below are from the first bridge delivery. The suite has grown since; each run prints its own counts.
`dotnet run ... -- --regeneration` runs only the regeneration and planted species group (`RegenerationTests.cs`).
`--stand`, `--planting` (floor light at every Scenario 1 stage, draft planting and Undo from the 3D walk, and reopening saves in `DraftPlantingTests.cs` and `WalkPlantingTests.cs`) and `--bridge` run the other groups. With no argument everything runs.
The seven Calibration Workbench POSTs are writes, but to the workbench's own stand and casebook. They are registered
outside the walk lock on purpose, and the suite checks that session, mark, tag, tag/remove and chat/clear leave the
walked woodland and its lock alone.

- Both Release builds had 0 warnings and 0 errors. Bridge passed 587 checks and Quick-Mark passed 12/12.
  A separate loopback HTTP smoke test exercised all five endpoints and a heartbeat.
- The runner drives PlayerApi with an OS-assigned loopback port and fake clock. It inventories all 63 POSTs.
  Malformed bodies reached parsing on 20 reads while locked and on all 40 writers after unlock.
  Those writers returned 409 during the lease. Selected valid commands verified commits and recovery.
  Each writer's full gameplay workflow was not exercised.
- Covered paused writer, proposal and survey races, expiry during a batch, mixed species and geometry,
  buffer edge, marks, protection, stale fences, approval, stumps, and 26 standing versus one fallen stem
  at year five. Bypassing the Crop guard, removing Habitat protection and raising the clamp each failed the
  intended test separately. So did hiding approved Fells, hiding the approved flag and ignoring north-south
  buffer distance. All faults were restored before the clean build.
- Not covered by these tests: storm-thrown trees with decay off. The independent review probed that case by hand
  and found them correctly left out.
- Known engine limit, outside this change: a Woodland Builder woodland set to Scots pine, birch or alder holds
  Sitka in the live session, so the snapshot (like the 2D page) reports Sitka there.
- **Cold P0 rebuild failed the hash check.** With SDK 8.0.133 and runtime 8.0.33 the unmodified
  `build/build-p0-core-ref.sh` produced `50e6115ac764e83f140aa4f7a400061f09ec1d041d652c3663253d4e1286d60b`.
  The initial mixed-runtime attempt produced `129d65ce6cc6a755b5e5b2722a82dc2c0951109db6a7857f0eb37dabc8de326f`.
  Used the repository's documented qualified-copy fallback. Source provenance matched and the installed DLL
  verified as `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. No pin changed.
  Browser, Unity and launcher tests were outside scope.
