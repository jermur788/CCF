# Independent review of Track 2 Lane A live marking

- Reviewer — GPT-6.3 Astra, high effort, standard speed
- Reviewed branch — `feat/multi-2d-bridge-live-marking-20261220`
- Reviewed commit — `b6e772598985ad465ba4c696385d51860ac48480`
- Comparison base — `02c216702dbe790448923e3175a1f4c7c76c9d98`
- Contract — `074ee59f70b71f2c74ba09d54309762ad56c6a00`, Spec 02, Spec 04 Lane A, owner decisions and live audit. Also checked Spec 01 Step 8 and Spec 03 OC-3/OC-4 for the effect on the player.
- G2/G3 result — conformance failed on live rack scope and the required ID-3 regression check. No integration performed.

## Verification

The initial worktree was clean. I ran `git fetch origin`, checked out the requested review branch at the reviewed commit and confirmed `git rev-parse HEAD` against the remote feature tip. I used `git show` for the specification branch and inspected the full eight-file diff. `git diff --name-only 02c21670..HEAD` stayed within the packet fence and `git diff --check 02c21670..HEAD` passed. No Core, save, page, project, route table, launcher or Unity files changed.

Commands from `Tools/MultiRackSitkaP1Lab` used SDK 8.0.134. The supplied scratch copy was unavailable, so I used another local copy of the ignored reference DLL with the required digest.

| Command | Result |
| --- | --- |
| `sha256sum .p0ref/SitkaLab.Core.dll` (verified with `sha256sum -c`) | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| `dotnet build MultiRackSitkaP1Lab.sln -c Release` | 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `dotnet build tests/UnityBridge.Tests/UnityBridge.Tests.csproj -c Release` | 0 warnings, 0 errors |
| `dotnet run --no-build -c Release --project tests/UnityBridge.Tests` | Exit 0. Stump species 65, main 809, live marking 1,762. Total 2,636. |
| `dotnet run -c Release --project <probe>/Review.csproj` | External harness against the reviewed Release assemblies reproduced B1. Retry and session checks passed. |
| `dotnet build <copy>/tests/UnityBridge.Tests/UnityBridge.Tests.csproj -c Release` then `dotnet <copy>/tests/UnityBridge.Tests/bin/Release/net8.0/UnityBridge.Tests.dll` | Isolated fault injection for B2. All 2,636 checks still passed. A separate probe confirmed the wrong HTTP 200. |

The probes used the in-process API, disposable data and loopback port 0. No browser, Node, Unity, Phase1.Save.Tests or 2D gate was run, per packet. Client compatibility below is from source inspection.

## Blocking B1 — Rack 2 marks can complete the Rack 1 objective

`src/Ui/MultiApi.UnityBridge.Live.cs:166-171`, `src/Ui/MultiApi.UnityBridge.cs:391-392,419`, `tests/UnityBridge.Tests/LiveMarkingTests.cs:215-223`

The live scope check allows trees in another rack when they fall within the 25 m display buffer. On the Scenario 1 starter that includes **all 126 living stems in Rack 2**. The bridge changes their actual marks and counts them toward Rack 1. This violates the packet's out-of-rack refusal and Decision 4's Rack 1 gate. The HUD would tell the player to return to Management with the task done while the tutorial still requires every Rack 1 mark.

1. In a fresh harness, post `multi/woodland/new` with the current fence, `choice="scenario-1-replica"`, `economyEnabled=false` and `confirmDiscardUnsaved=true`. This uses the tutorial's starter recipe. Read `unity-bridge/rack-snapshot?rack=0`.
2. Register rack index 0 with `walkKind="rack"`, `mode="mark"` and the Spec 02 `s1-walk-mark` objective (1 Crop, 1 Habitat, 2 Pending Fell). Acquire the lease.
3. Submit four single-item proposals with fresh request IDs, the walk and lease IDs and each latest fence. Mark `MA-B-0001` Crop, `MA-B-0002` Habitat and `MA-B-0003` and `MA-B-0004` Pending Fell. All four have `rackIndex=1` and `inBuffer=true`.
4. Each reply accepted one item. The revision advanced from 0 to 4. Final progress was `{"CropTree":1,"HabitatTree":1,"PendingFell":2,"complete":true}`. GET walk listed only those four Rack 2 IDs. The snapshot showed zero marks on Rack 1.

Require membership in the registered rack for every live mutation, including Clear and legacy-shaped batches during a live walk. Keep buffer trees visible and preserve legacy registrations. Replace the test expecting buffer acceptance with assertions for refusal, unchanged engine state, fence, changes and progress. Merely filtering progress would still let the walk edit the wrong rack.

## Blocking B2 — The required request reuse test passes when the server ignores every proposal

`tests/UnityBridge.Tests/LiveMarkingTests.cs:225-236` and `src/Ui/MultiApi.UnityBridge.Live.cs:145-147`

The reviewed implementation correctly returned 409 `RequestIdReused` when only the mark changed. The required Spec 04 check changes **both** the mark and fence after an intervening Clear. It can therefore pass solely because the revision changed.

1. In a disposable copy only, replace the serialized input to `RequestHash` with `request with { Proposals = [] }`. Leave the tests unchanged. Build and run the bridge suite. All 2,636 checks pass.
2. Against that copy, submit a Crop proposal and repeat its original request with just the mark changed to Habitat. Keep the same request ID, walk ID, lease, original fence and tree. The faulty server returns HTTP 200 with the cached accepted Crop result. The reviewed binary gives the required 409 for this same probe.

Keep the existing case and add a same-fence conflict using `Previous(firstPress)` and changing only the mark. Assert 409 `RequestIdReused`, unchanged current fence and marks, and successful replay of the original request. The isolated fault should then fail the suite.

## Other checks and interpretation decisions

- Twelve concurrent identical proposals returned identical replies with one revision increment. An invalid lease could neither reserve an ID nor replay it. Walk mismatch, expiry and a body held across cancel and replacement returned `WalkChanged`. Reusing an ID in a fresh walk succeeded. The shared lock covers the gate, fence check, commands and cache insertion.
- An intro walk refused a legacy batch clearing existing marks and a live mark with no revision change. Approved-plan downgrade, Crop/Habitat swaps, Habitat protection, dead and unknown IDs, net clears, form and competitor parity and stump species passed. The bridge only calls engine mark and draft-order commands.
- Observe as the default for a partial registration, null legacy walk fields, a plain downgrade notice, completion from `completeAt`, additive result fields and walk/lease checks before replay are consistent with the contract. The legacy page sends its observe flag to the launcher. The existing Unity reader at `2e156ee5` combines it with snapshot observe mode and reads batch results by name.
- `tests/UnityBridge.Tests/Program.cs:332-333` still enforces the full ordered legacy key lists followed by exact contract-2 additions. The sapling check remains intact.
- The save comparison uses equally revised woodlands after six equivalent commands through each route. This is a valid comparison because the frozen codec serializes the plan revision. A zero-command baseline would carry a different revision. The comparison passed and no save implementation changed.

INTEGRATION DECISION: NEEDS CHANGES
