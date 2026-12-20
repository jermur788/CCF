# Independent review of the 2D Polish Sweep

20 December 2026 · GPT-6.3 Astra · high effort · standard speed

**Approved for integration.** No blocking findings. All four items meet the packet. G2 acceptance and G3 measurement review cover this feature tip only. G4 integration and post-integration verification remain with the integrator.

- Reviewed `feat/multi-2d-polish-sweep-20261220` at `85d5d1ea86999fa29bf3a87cb001b5e31c30bbb3`. Both FETCH_HEAD and the checked-out HEAD matched.
- Base and target were `origin/integration/2d-sim` at `02c216702dbe790448923e3175a1f4c7c76c9d98`.
- `git diff --name-only 02c21670 HEAD` returned 21 files, all inside the fence. `git diff --check 02c21670 HEAD` passed. No Core, geometry payload, forestry or economy calculation, save codec, schema or golden file changed. The older v2 fixture edits change descriptions only.
- The untracked, read-only reference DLL matched SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after the builds.

## Reproduced checks

Run from `Tools/MultiRackSitkaP1Lab` with SDK 8.0.134. Browser runs were serial, using isolated servers and profiles. All review servers and browsers exited.

```bash
export NODE_OPTIONS=--no-warnings CCF_ANGLE=gl CHROMIUM=/usr/bin/chromium-browser DOTNET=$(command -v dotnet)
P=tests/polish-sweep-20261220
```

| Command | Result |
|---|---|
| `dotnet build MultiRackSitkaP1Lab.sln -c Release` | 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | 48 reachable modules, acyclic, 1 module script tag |
| `dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release && dotnet run --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release --no-build` | 0 warnings, 0 errors, 124/124 passed including BIV3-11 and pinned golden |
| `dotnet build tests/UnityBridge.Tests/UnityBridge.Tests.csproj -c Release && timeout 300s dotnet run --project tests/UnityBridge.Tests/UnityBridge.Tests.csproj -c Release --no-build` | 0 warnings, 0 errors, 809 main checks and 37 separate save guard checks passed |
| `node $P/approve-label.test.mjs` | 8/8 passed |
| `timeout 180s node $P/view25d-preload.test.mjs` | 19/19 passed |
| `timeout 180s node $P/veil-switch-measure.mjs 1280x720 --assert-preload` | 5/5 switches passed, 0 bare frames, 0 page problems |
| `timeout 180s node tests/custom-woodland-builder-e2e/e2e.mjs 1280x720` | 132/132 passed, including all five veil controls |
| `timeout 180s node $P/gpu-money-reread-measure.mjs 1920x1080 --reps=5 --stand=ma-1-mixed` | 15/15 timed actions completed, no alert |
| `timeout 180s node $P/gpu-money-reread-measure.mjs 1920x1080 --reps=5 --stand=custom-5rack` | 15/15 timed actions completed, no alert |

Additional probes used inline Node modules with the existing harness helpers. Each browser probe ran under `timeout 180s`. I did not repeat Core.Tests, hover, the 1920×1080 builder journey, Windows or Unity checks.

## Findings and reproduction

### NOTE 1 — The playable minimum is two racks

With the management graphics CDP helpers at 1280×720, open MA-1-MIXED and then the five-rack `fm-064-sitka-edge-broadleaves-v1` preset. Stage the first living tree via `pending/add`, re-read, open Work Plan and click Approve. Observe the button when the root gains the busy class, then read the live announcement. Both approvals succeeded. The button kept the correct wording throughout the request and both announcements began with the same wording after `Done:`.

| Rack count | Button with one order |
|---|---|
| 1, browser fixture | Approve whole Work Plan — 0 trees felled · 1 order |
| 2, live | Approve whole two-rack Work Plan — 0 trees felled · 1 order |
| 5, live | Approve whole 5-rack Work Plan — 0 trees felled · 1 order |

The builder options reported a minimum of 2, consistent with LaneClipper and ForestMakerRecipe. For the one-rack button only, temporarily give the page a one-area overview, call `renderPlan()`, then restore the original overview before approval. A live one-rack transaction was unavailable. The busy state uses a progress cursor and the existing button. The command label also feeds error messages. There is no separate busy caption.

### NOTE 2 — An in-flight pack read can finish after teardown

Hold the pine fetch in the preload test's browser loader, destroy the renderer, then resolve the fetch. The signal stayed live for the page cache. There were zero uploads, queued idle callbacks or follow-up Sitka requests for that renderer. Destroying during the first upload released that texture exactly once. The existing active-kit check and timer cancellation protected teardown.

- With pine held, switch oak → mixed → oak → mixed. Both mixed views were covered until ready, oak reappeared immediately, and each target pack was fetched once. All three final species used assets. A separate injected first pine HTTP 503 left oak visible, let Sitka finish and recovered behind the veil on demand. All 8 lifecycle and 3 failure-path assertions passed.
- On real WebGL2, create the veil probe's oak stand. After reveal, count texture creation and deletion, wait 7.8 seconds and dispatch a synthetic context-loss event on the canvas to invoke teardown. Textures rose from 43 to 57, geometries stayed at 57, and all 14 new textures received exactly one delete call. The canvas and active diagnostics disappeared. Driver memory reclamation was outside this probe.
- After idle, both pine switches and the Sitka switch took zero veil frames and fetched zero packs. Final diagnostics showed 95 geometries and 76 textures. With the E2E hold, pine had 68 covered frames and zero exposed hidden-species frames. All six normal switches had zero odd frames. Removing, hiding, making transparent, filtering the veil or filtering its parent each held one pine request. Both detectors independently counted 64, 64, 64, 64 and 63 exposed frames respectively. The changed hold preserves the negative controls.

### NOTE 3 — Recovery intentionally preserves ambiguous stand IDs

On a fresh MA-1-MIXED server, save twice to a disposable slot with distinct generations. For each case below list the slot, POST directly to `saves/recover`, and compare both files byte for byte. All 5/5 independent cases passed and the backup never changed.

| Primary | Listed | Recovery result |
|---|---|---|
| Valid | valid | HTTP 409, SlotPrimaryValid, preserved |
| Unknown ma-99 ID with updated checksum | incompatible | HTTP 409, SlotPrimaryIncompatible, preserved |
| Same ID change with stale checksum | incompatible | HTTP 409, SlotPrimaryIncompatible, preserved |
| Only checksum damaged | corrupt | HTTP 200, restored backup bytes |
| Truncated to 120 characters | corrupt | HTTP 200, restored backup bytes |

The decoder can report SaveBuiltInStandUnknown before checking the outer checksum. Corruption confined to the ID therefore receives the same protection as a newer stand. The guard checks that specific refusal in both listing and recovery under the existing host write discipline.

### NOTE 4 — Keep the real slot route test alongside BIV3-11

Inspect BIV3-11 in BuiltInHabitatSaveV3Tests.cs. It exercises the real slot store but reconstructs classification using source anchors and quoted identity codes. Formatting alone can break those anchors. The independent route coverage in SaveSlotGuardTests.cs verifies actual responses for another built-in, a Forest Maker stand and Money On, including disabled loading and recovery. Its 37 checks run in a separate harness from the 809 reported by the main runner, correcting the count description in BUILD-HANDOFF.md.

### NOTE 5 — Five-rack Money crosses 300 ms, with most time in API requests

The two timing commands above reported ANGLE on Mesa Intel UHD Graphics 630. Each measured five cycles after warm-up. Medians in milliseconds follow.

| Stand | Money On | Money Off | Re-read |
|---|---:|---:|---:|
| MA-1-MIXED, 244 stems | 99.9 | 98.5 | 60.0 |
| Five racks, 649 stems | 304.4 | 305.5 | 190.3 |
| Five-rack API intervals | 227.5 | 216.3 | 128.5 |
| Five-rack time outside API intervals | 85.0 | 89.6 | 65.7 |

The five-rack Money medians reproduce the diagnostic's near-threshold behavior. The script unions resource `startTime` through `responseEnd` at lines 54–56, including browser scheduling and transfer. Treat “server” as an API elapsed-time estimate. The session, overview and fenced lane requests dominate. No small UI-only cause emerged, so leaving the code unchanged meets the two-part rule.

INTEGRATION DECISION: APPROVE
