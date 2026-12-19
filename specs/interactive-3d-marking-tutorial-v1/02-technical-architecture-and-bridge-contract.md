# 02 — Technical Architecture and Bridge Contract

- **Spec ID:** SPEC-interactive-3d-marking-tutorial-V1 (part 2 of 4)
- **Status:** DRAFT — proposed contract; not implemented, not approved
- **Created / updated:** 2026-12-19
- **Context commit:** `300d6796ea990a0dd991292db33662d88b618711`; Unity reference `2e156ee5`
- **Evidence:** `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261219/00-LIVE-CODEBASE-AUDIT.md` (**Audit §n**)

## 1. Single source of truth

- **SST-1** Every forestry rule stays in the shared C# engine (`Tools/MultiRackSitkaP1Lab/src/Core/**`): Crop/Habitat
  exclusivity, Habitat protection from Fell and Prune, approved-plan lock, living-tree requirement, duplicates
  (Audit §1.4). Basal-area impact and the wind guardrail stay in the existing plan projection and tutorial copy.
- **SST-2** Work Plan staging stays in the engine (`AddPending` / `RemovePending`). Approval, execution and time advance remain
  2D-only and are never reachable through the bridge (ENGINE FACT, Audit §1.4).
- **SST-3** **Zero simulation math in Unity.** Unity renders, aims, sends one proposal per key press and displays what the
  server returns: marks, refusal reasons, stem-form words, objective progress. Unity MUST NOT decide whether a mark is
  allowed. The current client-side rule mirror `RackStand.Accepted` (`RackStand.cs:235-238`) is removed in live mode; key chips
  are always shown (spec 03) and the engine's refusal explains a refused press.
- **SST-4** Counting progress (e.g. "Competitors marked: 1/2") is done by the server from the walk's net changes, which it
  already tracks (`Walk.Record`, `MultiApi.Walk.cs:22-29`). Unity only displays the numbers.
- **SST-5** Saved games are untouched: **no save schema change**, no new saved field, no change to source tokens or
  fingerprints. Target: zero save breakage (§7).

## 2. Walk kinds and modes

| walkKind | Who opens it | Mode | Enforced by |
|---|---|---|---|
| `intro` | Begin Scenario 1 / Restart | **observe** always | server (new), launcher flag, Unity flag |
| `rack` | Walk This Rack in 3D | **mark** when the page asks for it and the plan is not approved; else observe | server (new), launcher flag, Unity flag |

Changes:

- **M-1 (page, Lane D)** `walk.js` sends `observeOnly: false` to the desktop host **only** for `walkKind: 'rack'` when the server
  reports `liveMarking: true` in `GET status` and the plan is not approved; otherwise `true` (today always `true`, `walk.js:253`).
- **M-2 (server, Lane A)** `POST walk` accepts optional `walkKind` and `mode`; the server refuses `mode:"mark"` with
  `walkKind:"intro"` (`WalkIntroObserveOnly`) and downgrades `mark` to `observe` when the Work Plan is approved (reply carries
  `mode:"observe"` and `notice`). Absent fields = **legacy** (today's behaviour) so an older page keeps working.
- **M-3 (server, Lane A)** `GET rack-snapshot` emits `observeOnly` (true for observe mode). Unity already honours this optional
  field (`RackSession.cs:276-280`), so the server becomes authoritative.
- **M-4 (server, Lane A)** `POST proposals` on an observe-mode walk is refused with `WalkObserveOnly` (closes G-B2).
- **M-5 (launcher, Lane B)** No flag change needed: `--observe-only` is already omitted only for a literal `observeOnly:false`
  (`RackWalk.cs:56-58`). Unity remains observe-only if **either** the flag or the snapshot says so.

## 3. Live marking model

### 3.1 Sequence (rack walk, mark mode)

```
Page            Server (PlayerApi)                 Launcher            Unity
POST walk {rackIndex, fence, walkKind:"rack", mode:"mark", objective?}
 ─────────────► walk=opening, mode=mark ◄─────────
postMessage ccf-walk-rack-3d (observeOnly:false, walkKind:"rack") ──► CCF.exe --ccf-bridge-url=… --ccf-bridge-rack=0 --ccf-walk-kind=rack
                                                                    GET walk (opening) → POST lock → GET walk (walking)
                                                                    GET rack-snapshot (observeOnly:false, trees[].form, rivalsOf, objective)
                                   key C on tree T:  paint "wet" → POST proposals {requestId, walkId, leaseId, fence, proposals:[{treeId:T, mark:"CropTree"}]}
                ◄────────────────────────────────────────────────── 
                engine MarkCrop → fence', results, tree state, progress
                ──────────────────────────────────────────────────►  paint "dry" (confirmed) / revert + refusal toast
                                   … heartbeat lock every 15 s …
                                   Esc → Return to Management: wait for in-flight request (≤ 2 s) → POST unlock
Page poll GET walk → returned, changes[] → reread(true) → receipt + tutorial check
```

### 3.2 Optimistic vs server-confirmed paint

- **LM-1** On key press Unity paints immediately in a **staged** style (spec 03 §3: same shape, 55 % opacity, no grain) and
  sends one single-item `proposals` request.
- **LM-2** On `accepted:true` Unity switches to the **confirmed** paint. On `accepted:false` Unity removes the staged paint,
  restores the previous confirmed mark, and shows the refusal toast with the server's `reason` (spec 03 §4).
- **LM-3** Requests are **serialised**: one in flight; further presses queue per tree and collapse (last press wins, e.g. C then
  C again = no request if the first is still queued).
- **LM-4** Loopback latency is expected to be milliseconds (INFERRED; to be measured in Lane C's gate). If no reply within 2 s
  Unity keeps the staged paint, shows "Waiting for Management…" in the bar, and retries with the **same requestId** (§3.4).
- **LM-5** The batch-on-exit path (`RackSession.Submit`, `RackSession.cs:197-243`) is kept only for legacy (`mode` absent) and
  removed from live mode. In live mode a crash or expiry loses **at most the in-flight press**, not the whole walk (fixes G-B3).

### 3.3 Proposed wire contract (additive; legacy requests stay valid)

All routes under `/s/<cap>/api/unity-bridge/`, same guards (Host, capability, Origin, JSON content type; Audit §1.1).

#### `GET status`
```json
{ "locked": true, "remainingSeconds": 54, "liveMarking": true, "contract": 2 }
```
`liveMarking`/`contract` are new. Absent ⇒ contract 1 (today).

#### `POST walk` (register)
```json
{ "rackIndex": 0, "fence": { "...": "unchanged" },
  "walkKind": "rack", "mode": "mark",
  "objective": { "id": "s1-walk-mark", "title": "Mark Rack 1 at Eye Level",
                 "targets": { "CropTree": 1, "HabitatTree": 1, "PendingFell": 2 },
                 "completeAt": { "CropTree": 1, "HabitatTree": 1, "PendingFell": 2 } } }
```
Reply (adds `walkKind`, `mode`, `objective`, optional `notice`):
```json
{ "walkId": "6f1c…", "state": "opening", "rackIndex": 0, "bufferM": 25,
  "walkKind": "rack", "mode": "mark", "objective": { "...": "echo" }, "changes": [] }
```
`objective` is page-supplied text and numbers (max 2 KiB; strings ≤ 120 chars; targets 0–20), echoed verbatim; the server only
counts. New refusals: `WalkIntroObserveOnly`, `BadRequest` for malformed objective.

#### `GET rack-snapshot` — additive fields
```json
{ "...existing...": "unchanged",
  "observeOnly": false,
  "walk": { "walkId": "6f1c…", "mode": "mark", "walkKind": "rack" },
  "objective": { "...": "echo of registration, or null" },
  "progress": { "CropTree": 0, "HabitatTree": 0, "PendingFell": 0, "complete": false },
  "trees": [ { "...existing tree fields...": "unchanged",
               "form": { "timberQualityClass": "ClassC", "crownVigor": "CoDominant", "defectNote": "Forked stem" },
               "candidate": { "crop": false, "habitat": true } } ],
  "rivalsOf": { "MA-A-014": [ { "treeId": "MA-A-019", "rank": 1 }, { "treeId": "MA-A-011", "rank": 2 } ] } }
```
- `form` comes from the engine's existing read-only marteloscope (`MultiAreaContinuation.ReadMarteloscope`,
  `Commands.Habitat.cs:71-74`), the same values the Tree tab shows (`MultiApi.View.cs:438`). Living stems only; `null` for
  snags. No Core change required.
- `rivalsOf` lists, for each **Crop Tree in the selected rack**, the engine's ranked top-5 competitors (the existing competition
  report used by `api/multi/competition`). Read-only.
- **Where the page reads `rivalsOf`, including browser-only play.** The page calls `GET api/unity-bridge/rack-snapshot?rack=<index>`
  itself. It reads it when the `rack1-framework` step starts and again after each map mark, as well as after a walk returns. No
  walk, lease or desktop app is needed: the Lab server always registers the bridge routes (`MultiRoutes.cs:304`), and the writer
  guard wraps only POSTs (`MultiApi.UnityBridge.cs:40-45`, `:47`, `:159`; VERIFIED at `300d6796`). So BR-1 does not depend on a
  3D walk. The page MUST NOT compute competition itself.
- `progress` counts the walk's **net** changes by resulting mark (`after`), so marking then clearing counts 0.

#### `POST proposals` — live form
```json
{ "requestId": "1d9f3c2e-…", "walkId": "6f1c…", "leaseId": "<64 hex>", "fence": { "...": "latest" },
  "proposals": [ { "treeId": "MA-A-019", "mark": "PendingFell", "rivalOf": "MA-A-014" } ] }
```
Reply (adds `requestId`, `tree`, `progress`, `code` stays):
```json
{ "requestId": "1d9f3c2e-…", "fence": { "...": "next" }, "accepted": 1, "rejected": 0,
  "results": [ { "treeId": "MA-A-019", "mark": "PendingFell", "accepted": true, "code": "Accepted",
                 "reason": "Added a pending Fell order.",
                 "tree": { "cropTree": false, "habitatTree": false, "pendingFell": true, "approvedFell": false } } ],
  "progress": { "CropTree": 1, "HabitatTree": 1, "PendingFell": 1, "complete": false } }
```
- `walkId` (new, optional for legacy): must equal the current walk and state `walking`, else `WalkChanged` (stale-session
  protection, §5).
- `rivalOf` (new, optional): if the engine ranks `treeId` among `rivalOf`'s top-5 competitors, the pending order's reason becomes
  "Competitor of Rack 1 · Tree 14 (marked in 3D)"; otherwise the existing "Proposed in the 3D view." Never refuses.
- `tree` echoes the **engine's** resulting state for that tree so Unity never infers it.
- Refusal example (Habitat protection, ENGINE FACT `HabitatTreeRetained`, `Commands.Fell.cs:30-31`):
```json
{ "requestId": "…", "fence": { "...": "unchanged revision" }, "accepted": 0, "rejected": 1,
  "results": [ { "treeId": "MA-A-007", "mark": "PendingFell", "accepted": false, "code": "HabitatTreeRetained",
                 "reason": "unmark this retained Habitat Tree before proposing it for Fell",
                 "tree": { "cropTree": false, "habitatTree": true, "pendingFell": false, "approvedFell": false } } ],
  "progress": { "CropTree": 1, "HabitatTree": 1, "PendingFell": 0, "complete": false } }
```
  The player-facing sentence for each code is mapped in spec 03 §4 (presentation wording only; the code decides).

#### `GET walk` — live changes
While `walking`, `changes` is **populated** in contract 2 (today it is empty, `Walk.cs:34`), and `progress` + `objective` are
included. The page uses this after return and on reload recovery.

### 3.4 Idempotent retry

- **ID-1** `requestId` is a client UUID per logical press. The server keeps, per walk, the last 64 `(requestId, body hash,
  reply)` entries.
- **ID-2** Same `requestId` + same body hash ⇒ the cached reply is returned with HTTP 200, even if the fence has since moved.
  Nothing is applied twice.
- **ID-3** Same `requestId` + different body ⇒ 409 `RequestIdReused`.
- **ID-4** Unknown `requestId` with a stale fence ⇒ today's `PlayerPlanStateStale` refusal; Unity then re-reads the snapshot
  fence (new GET), re-sends **only** presses whose staged state differs from the snapshot.
- **ID-5** The cache lives in the `Walk` object (session-only memory) and dies with the walk. Never saved.

### 3.5 Undo / clear

- `Backspace` and `U` send `ClearMark` (engine priority Crop → Habitat → Pending Fell, `UnityBridge.cs:379-382`).
- Pressing a tree's own mark key again sends `ClearMark` (toggle, as today `RackStand.cs:229`).
- Mouse marking (spray left-click and clear right-click, spec 03 §2.1) maps onto the **same** single-item `proposals` requests
  as the keys. A left-click sends the chosen `CropTree` / `HabitatTree` / `PendingFell` and never `ClearMark`; a right-click
  sends `ClearMark`. Each click is one logical press with its own `requestId`, and LM-1…LM-5 and §3.4 apply unchanged. There is
  **no new wire field, route or refusal code**: the server cannot tell a click from a key press.
- No server "undo" endpoint is added. A future Ctrl+Z (OD, not V1) would send the inverse proposal for the last confirmed
  change, as a normal request.
- Page-side undo stack: on return the page already drops undo entries for trees changed in 3D (`walk.js:123-124`); unchanged.

### 3.6 Sync back on exit

- Return to Management: Unity stops accepting presses, waits ≤ 2 s for the in-flight request, then `unlock`. Queued but unsent
  presses are **sent first** (≤ 0.35 s budget on window close, as today `RackSession.cs:203-206`), else reported as "not sent".
- The page's existing poll sees `returned`, calls `reread(true)`, shows the receipt and lets the tutorial re-evaluate
  (`walk.js:112-135`). No new page refresh mechanism is required.

## 4. Readability data path (closes G-B6, G-B7)

- **RD-1 (Lane A)** Add `form` and `candidate` per living tree and `rivalsOf` per Crop Tree to `rack-snapshot` (§3.3). Read-only,
  computed once per snapshot. Budget: the 0.16 ha starter has about 288 stems (1 800/ha × 0.16, ENGINE recipe), so this is small
  (INFERRED).
- **RD-2 (Lane C)** `RackSitkaForms.Pick` chooses from `form.defectNote` + `form.crownVigor`, not from the mark or an ID hash:
  Straight bole → clean forms; Minor sweep → swept form (needs art, OD-3); Forked stem → `Forked`/`ForkedB`; Coarse branching →
  `Wolf`; Trunk cavity → `Habitat`; Suppressed → narrow/lower form. A mark change never swaps the tree model (today a Habitat
  mark swaps to the `Habitat` model, `RackSitkaForms.cs:20`).
- **RD-3 (Lane C)** The ID hash keeps only cosmetic variation (yaw, tone), as `WoodlandSpruce.Variation` does today.
- **RD-4** Broadleaves keep their mature display models (`RackStand.cs:145-146`); their `form` is shown in the hover bar only.

## 5. Failure handling

| Situation | Behaviour |
|---|---|
| Mid-walk cancel from the page (`walk/cancel`) | Lease dropped; confirmed marks **stay** in the draft plan; Unity's next request gets 409 → bar shows "Management ended this walk. Your confirmed marks are in the Work Plan." → Return. Receipt: "3D walk cancelled — N marks stay in your draft Work Plan" (existing wording, `walk.js:16`). |
| Unity crash / killed | Launcher posts `walk/cancel` (`WalkRegistration.cs:43-64`) or the lease expires in 60 s. Confirmed marks stay. Launcher copy (Lane B): "The 3D woodland closed unexpectedly. Marks confirmed before it closed are in your draft Work Plan. Check the map before continuing." |
| Lease lost (heartbeat failed 60 s) | Unity stops sending, shows a notice, returns. Unsent presses listed as not sent. |
| Stale session (woodland replaced after expiry) | `walkId`/`leaseId`/fence mismatch ⇒ `WalkChanged` / `UnityBridgeLeaseInvalid` / `PlayerSessionMismatch`; Unity never re-targets a new session (`RackSession` is one-per-walk, `RackSession.cs:10`). |
| Approved plan | Registration downgrades to observe (M-2); Unity shows "Work Plan approved · View only" (existing). |
| Inspection open / survey | Existing inspection blocker refuses lock and writes (`UnityBridge.cs:145-157`). |
| Paint fit fails | `ade44801` skip-and-log: mark still applies, no paint, one warning per cause (Audit §3.5). |
| Two walks | Launcher refuses the second (`Busy`), server refuses a second registration while opening/locked (Audit §2.3, §1.2). |

## 6. Security and privacy (unchanged posture)

Loopback only, per-launch capability, Origin check, strict JSON members, lease secret never logged (Unity redacts 64-hex
strings in refusals, `RackSession.cs:236`). New fields keep strict member lists. `objective` text is page-authored and displayed
with rich text disabled in Unity (`RackWalkHud.cs:42`).

## 7. Save-file safety

- **SV-1** No save schema change: proposals mutate the same in-memory engine state the 2D commands mutate; Crop marks and
  Pending orders are saved by the existing codec (`Phase1SaveCodec.cs:222`, `:250-259`).
- **SV-2** Saving is impossible during a walk: `POST api/multi/save` is a writer and is refused while the lease is held
  (`MultiRoutes.cs:223`; `UnityBridge.cs:56-71`); Unity's F5/F9 show "Use Management to save or load this woodland."
  (`RackStand.cs:249-253`).
- **SV-3** Habitat marks remain session-only (pre-existing, Audit G-B10). Track 2 does not change that; OD-4 asks the owner
  whether a separate, reviewed save-schema task should persist them. Until then tutorial copy follows spec 01 BR-5.
- **SV-4** The idempotency cache and walk progress are memory-only and never written.

## 8. Compatibility matrix

| Page | Server | Unity | Result |
|---|---|---|---|
| new | new (contract 2) | new | Live marking |
| new | new | old (`2e156ee5`) | Unity batches at exit (legacy path, no requestId); still correct; no live progress |
| old (always observe) | new | any | Observe-only, as today |
| new | old (no `liveMarking`) | any | Page falls back to observe-only (M-1) |
