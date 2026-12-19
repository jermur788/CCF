# Track 2 — Live Codebase Audit: Interactive 3D Tree Marking + Scenario 1 Tutorial

**Status:** DRAFT audit, docs only. No production code was edited.
**Branch:** `docs/track2-3d-marking-tutorial-spec-20261219`
**Base (context commit):** `300d6796ea990a0dd991292db33662d88b618711` (= `origin/integration/2d-sim` at audit time)
**Unity source read (read-only):** `origin/feat/unity-ccf-bark-paint-marks-20261218` at `2e156ee5284b1648f7b2367db50982796901be38`
(contains `ade44801` "Keep rack walks and staged marks intact when bark fitting fails" and `dc825604` "Document Irish CCF source marks and linked rack display choices").
**Audit date:** 2026-12-19.

## How to read this document

Every claim carries one evidence label:

- **VERIFIED** — read directly in code or docs at the cited commit (path + line or symbol).
- **INFERRED** — follows from verified code by reasoning, but was not executed or observed at runtime.
- **NOT FOUND** — searched for and not present at the cited commit.

Path shorthands: `Lab/` = `Tools/MultiRackSitkaP1Lab/`, `Ui/` = `Lab/src/Ui/`, `Core/` = `Lab/src/Core/`,
`Launcher/` = `Tools/CcfUnifiedLauncher/`, `Unity@2e156ee5:` = file read with `git show 2e156ee5:<path>`.
Line numbers are for the cited commit.

No Unity Editor, Unity Player, Windows desktop launcher, browser or Node.js run was performed for this audit. Node.js is not
installed in the authoring environment, so no JavaScript test was executed either. Nothing here is runtime-verified.

---

## Executive summary (the ten facts that drive the design)

1. **A mark-mutation endpoint already exists.** `POST api/unity-bridge/proposals` applies `CropTree`, `HabitatTree`,
   `PendingFell` and `ClearMark` through the shared C# engine under a lease and a fence (`Ui/MultiApi.UnityBridge.cs:53`,
   `:316-397`). **VERIFIED.** There is no separate "mark" or "undo" endpoint. **NOT FOUND.**
2. **Today every 3D walk is observe-only, by browser choice.** `walk.js` always posts `observeOnly: true` to the desktop app,
   for both the intro walk and Walk This Rack in 3D (`Ui/multi/walk.js:253`). **VERIFIED.** The launcher and Unity already
   support a non-observe-only rack walk (`Launcher/Core/RackWalk.cs:56-58`, `Unity@2e156ee5:Assets/ForestPrototype/Bridge/RackStand.cs:224-238`). **VERIFIED.**
3. **Unity marking is batch-on-exit, not live.** Unity keeps staged marks in a local `Pending` dictionary and calls
   `proposals` once, after the walk closes (`Unity@2e156ee5:.../Bridge/RackSession.cs:305`, `:197-243`). **VERIFIED.** So
   "live-synced Work Plan" does not exist yet; the page learns of 3D marks only through `walk` `changes` after return
   (`Ui/MultiApi.Walk.cs:31-35`). **VERIFIED.**
4. **Habitat protection and Crop/Habitat exclusivity are engine rules.** `AddPending` refuses a Habitat Tree
   (`HabitatTreeRetained`) and a Crop Tree (`CropTreeRetained`); `MarkCrop` clears Habitat and `MarkHabitat` clears Crop in
   the same publish (`Core/MultiArea/MultiAreaContinuation.Commands.Fell.cs:27-31`, `.Crop.cs:24-31`, `.Habitat.cs:33-39`).
   **VERIFIED.** The bridge never approves or executes (`proposals` only calls Mark/Unmark/AddPending/RemovePending).
   **VERIFIED.**
5. **Unity duplicates a subset of those rules client-side and hides refused keys instead of showing a refusal.**
   `RackStand.Accepted` (`RackStand.cs:235-238`) stops X on a Habitat/Crop tree, so the player sees no key rather than a
   "Habitat Trees are protected" message. **VERIFIED.**
6. **The 3D trees are not drawn from engine stem-form data.** Unity picks each Sitka's 3D form from its *current mark*
   (Habitat → `Habitat`, Crop → `CropInterior`) or else from a hash of its ID (`Forked`, `Wolf`, `BrokenTop`…)
   (`Unity@2e156ee5:.../Bridge/RackSitkaForms.cs:18-42`). The engine's marteloscope (`timberQualityClass`, `crownVigor`,
   `defectNote` = Straight bole / Minor sweep / Forked stem / Coarse branching / Trunk cavity) exists
   (`Core/MultiArea/Marteloscope.cs:11-56`) but is **not** in the rack snapshot (`Ui/MultiApi.UnityBridge.cs:227-236`).
   **VERIFIED.** A "forked" tree in 3D can be Class A in Management. This is the largest blocker to visual-first marking.
7. **Habitat marks are session-only and are not saved.** `StandRecords` "are NEVER saved" and a Load starts a fresh set
   (`Core/MultiArea/StandRecords.cs:3-5`; `MultiAreaContinuation.cs:149`). Crop marks and Pending/Approved orders are saved
   (`Core/Phase1/Phase1SaveCodec.cs:222`, `:250-259`). **VERIFIED.** Pre-existing, independent of 3D, but it affects the
   tutorial promise "keep one tree as a Habitat Tree".
8. **Stage 1's release gate cannot be met by 3D Fell marks.** `rack1CropsQueued` counts only rivals linked to a Crop Tree by
   the 2D competitor batch (`batch.kind === 'competitors'`) (`Ui/multi/tutorial/checks.js:392-457`). A 3D `PendingFell` has
   no focal Crop Tree, so it would not count. **VERIFIED (code) / INFERRED (consequence).**
9. **The CLI flags named by the owner are real.** `--ccf-bridge-url=`, `--ccf-bridge-rack=`, `--observe-only`,
   `--ccf-walk-kind=intro|rack` (`Launcher/Core/RackWalk.cs:72-85`). **VERIFIED.**
10. **The "two leftover GitHub account links" are not in the launcher.** They are two distinct account-bearing URLs (a
    GitHub blob link on the owner account, path `<owner>/CCF/blob/review/...661...`, and a sibling `<owner>/CCF/blob/docs/...641-661...`
    acceptance link) repeated in `Core/TrustTables.cs` lines 59-60, 65-66, 71-72, 105-106, and pinned by
    `Lab/tests/Core.Tests/Program.cs:192-193`. **VERIFIED.** `Launcher/**` contains no `github` string. **VERIFIED (NOT FOUND in launcher).**

---

## 1. Engine and local Unity bridge

### 1.1 Transport and guards (all bridge routes)

| Fact | Evidence | Label |
|---|---|---|
| The page server listens on `127.0.0.1` only, ephemeral port; refuses to start on any other bound address. | `Ui/Program.cs:63`, `:73-78` | VERIFIED |
| A fresh 256-bit capability token per launch; every route lives under `/s/<capability>/`. | `Ui/Program.cs:53`; `Ui/PlayerApi.cs:138-143` | VERIFIED |
| Guard order: Host header (DNS-rebinding) → capability → route/method → `Origin` (every POST must carry this page's origin) → JSON content type. | `Ui/PlayerApi.cs:132`, `:140`, `:175-180`, `:303` | VERIFIED |
| Bridge routes are registered **last**, so the lease guard wraps every earlier POST, including 2D commands. | `Ui/MultiRoutes.cs:304`; `Ui/MultiApi.UnityBridge.cs:36-45` | VERIFIED |
| While a Unity lease is live, every non-read-only POST from the 2D page returns **409** `UnityBridgeLocked` ("The 3D view has the woodland open…"). A fixed allow-list of read-only POSTs (hit tests, competition, candidates, projections, previews) stays open. | `Ui/MultiApi.UnityBridge.cs:26-34`, `:56-71`, `:83-84` | VERIFIED |
| Refusals are written as `409 { error: Notice, refusal: Notice }` (both keys, for page vs dialog callers). | `Ui/MultiApi.UnityBridge.cs:90-91` | VERIFIED |
| Unity's client accepts only `http://127.0.0.1:<port>/s/<64 hex>/api/unity-bridge/`, no redirects, no proxy, sends `Origin`. | `Unity@2e156ee5:.../Bridge/RackSession.cs:56-87` | VERIFIED |

### 1.2 Endpoint inventory (`/s/<cap>/api/unity-bridge/…`)

| Route | Method | Request | Response (200) | Refusals | Evidence |
|---|---|---|---|---|---|
| `status` | GET | — | `{ locked: bool, remainingSeconds: int }` | — | `UnityBridge.cs:50`, `:93-98` — VERIFIED |
| `lock` (acquire) | POST | `{}` (no `leaseId`) | `{ leaseId: 64-hex, expiresInSeconds: 60, heartbeatSeconds: 15, expiresAtUtc }` | `UnityBridgeLocked` (another live lease), `UnityBridgeBusy` (2D write in flight), inspection blocker | `:51`, `:102-142`, `:17` — VERIFIED |
| `lock` (renew/heartbeat) | POST | `{ leaseId }` | same as acquire | `UnityBridgeLeaseInvalid` | `:120`, `:135-141` — VERIFIED |
| `unlock` | POST | `{ leaseId }` (required) | `{ locked: false, remainingSeconds: 0 }`; sets walk state `returned` | `UnityBridgeLeaseInvalid` | `:52`, `:121-126` — VERIFIED |
| `walk` (read) | GET | — | `{ state: "idle" }` or `{ walkId, state, rackIndex, bufferM: 25, changes: [] \| [{treeId, before, after}] }` (changes only after the walk ends) | — | `UnityBridge.cs:48`; `Walk.cs:31-35`, `:46-56` — VERIFIED |
| `walk` (register) | POST | `{ rackIndex, fence }` (strict members) | the new walk, state `opening` | `UnityBridgeLocked`, `WalkOpening`, `UnityBridgeBusy`, `PlayerSessionMismatch` / `PlayerSourceStale` / `PlayerPlanStateStale`, `UnknownRack` | `Walk.cs:58-76` — VERIFIED |
| `walk/cancel` | POST | `{ walkId }` | the walk; `opening`/`walking` → `cancelled` and lease dropped; a late cancel never overwrites `returned`/`expired` | `WalkChanged` | `Walk.cs:78-95` — VERIFIED |
| `rack-snapshot` | GET | `?rack=<int>&bufferM=<0..40, default 25>` | `{ stand, rack, bufferM, fence, workPlanApproved, trees[], plantedSaplings[], stumps[] }` | 400 `BadRequest`, `UnknownRack` | `UnityBridge.cs:159-192` — VERIFIED |
| `proposals` | POST | `{ leaseId, fence, proposals: [{ treeId, mark }] }`, `mark ∈ CropTree \| HabitatTree \| PendingFell \| ClearMark` | `{ fence, accepted, rejected, results: [{ treeId, mark, accepted, code, reason }] }` | 400 `BadRequest`; 409 `UnityBridgeLeaseInvalid`; fence refusals; per-item refusals in `results` | `UnityBridge.cs:312-397` — VERIFIED |

**Rack-snapshot tree record** (`UnityBridge.cs:227-236`, VERIFIED): `treeId, areaId, rackIndex, inBuffer, xM, yM(0), zM,
speciesId, heightM, dbhCm, crownRadiusM, isLiving, cropTree, habitatTree, pendingFell, approvedFell`. Standing dead stems
(snags) are included; extracted/broken-down deadwood is not (`:215-224`). Stumps and planted oak/beech saplings are separate
lists so older players never treat them as stems (`:241-289`). **No** `timberQualityClass`, `crownVigor`, `defectNote`,
crop/habitat candidate flags or competitor data are in the snapshot. **VERIFIED (NOT FOUND in snapshot).**

`observeOnly` in the snapshot: Unity reads an *optional* `observeOnly` boolean from `rack-snapshot`
(`RackSession.cs:275-280`), but the server never emits it (`UnityBridge.cs:178-191`). **VERIFIED.** Observe-only is
therefore enforced only by the launch flag in Unity, not by the server.

### 1.3 Walk lifecycle, lock and cancel

States: `idle → opening → walking → returned | cancelled | expired` (`Walk.cs:19`, `UnityBridge.cs:79`, `:124`, `:133`;
`Walk.cs:91`). **VERIFIED.**

1. Page `POST walk {rackIndex, fence}` registers `opening` (no lease yet) (`Walk.cs:58-76`).
2. Page posts `{ type: 'ccf-walk-rack-3d', bridgeUrl, rackIndex, observeOnly: true, walkKind }` to the desktop host
   (`walk.js:253`); the launcher starts `CCF.exe` (`Children.cs:26-62`).
3. Unity: `GET walk` must be `opening` for its rack → `POST lock` → `GET walk` must now be `walking` with the **same** walkId
   → `GET rack-snapshot` (`RackSession.cs:254-271`). Acquiring a lease re-checks the registration's fence and inspection
   state and cancels a stale registration (`Walk.cs:39-44`, `UnityBridge.cs:130-133`).
4. Heartbeat every 15 s; Unity gives up after 60 s without a successful renewal (`RackSession.cs:146-170`); server lease is 60 s
   and expiry flips the walk to `expired` (`UnityBridge.cs:17`, `:73-81`).
5. On close Unity submits staged marks once (`RackSession.cs:305`), then `unlock` (`:327-338`) → walk `returned`.
6. Page polls `GET walk` each 1 s (1.5 s/3 s on errors) and on `returned|cancelled|expired` calls `reread(true)` and shows a
   receipt (`walk.js:141-179`, `:112-135`, `:92-103`).

Mid-walk cancel from the page: `walk/cancel` drops the lease immediately (`Walk.cs:88-92`); Unity's next `lock` renewal gets
409 → `invalidLease` → staged marks **discarded** with a message, and no unlock is sent (`RackSession.cs:113-118`, `:317-324`).
**VERIFIED.** Crash/kill: the launcher's `WalkRegistration.ReleaseAsync` posts `walk/cancel` for the walk it observed at launch
(`Launcher/Core/WalkRegistration.cs:43-64`); otherwise the lease expires after 60 s. **VERIFIED.**

### 1.4 Mark application (`ApplyProposalsLocked`, `UnityBridge.cs:342-397`) — VERIFIED

| Mark | Engine call | Notes |
|---|---|---|
| `CropTree` | `session.MarkCrop` | Clears an existing Habitat mark in the same publish (`Commands.Crop.cs:24-31`). Refused if the tree is in Pending/Approved Fell (`CropAlreadyPlannedForFell`) or already Crop (`CropAlreadyMarked`). |
| `HabitatTree` | `session.MarkHabitat` | Clears Crop in the same publish (`Commands.Habitat.cs:33-39`). Refused if in a Fell plan (`HabitatAlreadyPlannedForFell`), a Prune plan (`HabitatAlreadyPlannedForPrune`) or already Habitat (`HabitatAlreadyMarked`). |
| `PendingFell` | `session.AddPending(..., "Proposed in the 3D view.")` | Refused for Crop (`CropTreeRetained`), Habitat (`HabitatTreeRetained`), duplicates incl. a queued Prune (`WorkDuplicateTreeId`, re-worded by the bridge), dead stems (`WorkTreeNotLive`), approved plan (`WorkPlanAlreadyApproved`) (`Commands.Fell.cs:10-36`). |
| `ClearMark` | `UnmarkCrop` / `UnmarkHabitat` / `RemovePending`, in that priority | `NothingToClear` if none. |

Batch rules: every occurrence of a repeated treeId is refused (`DuplicateProposal`, `:330-332`); any Approved Work Plan
refuses every item (`WorkPlanAlreadyApproved`, `:355-356`); lease expiry is re-checked per item (`:366-370`); items are applied
in order and each success advances the fence returned to the caller (`:384`, `:396`). Each accepted item bumps
`PlanStateRevision` once (`Commands.*.cs`). The walk records **net** before→after per tree, so marking then clearing leaves no
change (`Walk.cs:22-29`).

**No auto-approve / no auto-fell:** the bridge calls no `Approve`, `Execute` or `Advance` (`UnityBridge.cs:371-383`). The 3D
Fell is a Pending order only. **VERIFIED.**

**Management refresh on return:** `finish()` waits for the page to be idle, prunes undo entries that touch trees changed in 3D,
then `reread(true)` and lists the net changes in `#walk-changes` (`walk.js:112-135`, `multi.html:1088-1090`). **VERIFIED.**

### 1.5 GAP LIST — current bridge vs live interactive 3D marking

| # | Gap | Evidence | Label |
|---|---|---|---|
| G-B1 | Browser always requests observe-only; no rack walk is interactive today. | `walk.js:253` | VERIFIED |
| G-B2 | Server does not know whether a walk is observe-only or its kind; `proposals` would accept marks from any lease holder. Observe-only is enforced only in Unity. | `Walk.cs:11`, `UnityBridge.cs:316-340` | VERIFIED |
| G-B3 | Marks are submitted once at exit, not per action; no live sync, and a crash/expiry discards every staged mark. | `RackSession.cs:305`, `:317-324` | VERIFIED |
| G-B4 | No request id / idempotency key: a retried `proposals` after a lost response fails the fence (`PlayerPlanStateStale`) or re-applies against a new fence; Unity cannot tell "applied but reply lost" from "not applied". | `UnityBridge.cs:313`, `:338` | VERIFIED (code) / INFERRED (failure mode) |
| G-B5 | `walk.changes` is empty while walking, so the page (and the tutorial) cannot show live progress. | `Walk.cs:34` | VERIFIED |
| G-B6 | Snapshot omits engine stem form (`timberQualityClass`, `crownVigor`, `defectNote`) and candidate flags; Unity form choice is mark-/hash-driven. | `UnityBridge.cs:227-236`; `RackSitkaForms.cs:18-42`; `Marteloscope.cs:11-56` | VERIFIED |
| G-B7 | Snapshot omits per-Crop-Tree competitor ranking; a 3D Fell carries no focal Crop Tree, so tutorial release links cannot form. | `UnityBridge.cs:227-236`; `checks.js:392-457` | VERIFIED |
| G-B8 | `PendingFell` reason is a fixed string "Proposed in the 3D view."; no "competitor of <Crop Tree>" reason. | `UnityBridge.cs:377` | VERIFIED |
| G-B9 | No server-side "undo last" — only `ClearMark`; net-change collapse is server-side only. | `UnityBridge.cs:323`, `Walk.cs:22-29` | VERIFIED |
| G-B10 | Habitat marks are session-only and lost on Save/Load (affects any Habitat marked in 2D or 3D). | `StandRecords.cs:3-5` | VERIFIED |
| G-B11 | The optional `observeOnly` snapshot field Unity understands is never sent. | `RackSession.cs:276-280`; `UnityBridge.cs:178-191` | VERIFIED |
| G-B12 | A rack walk on an approved plan can open (page asks first) but every mark is refused; Unity shows "Work Plan approved · View only". | `walk.js:236-244`; `RackStand.cs:226`, `:274` | VERIFIED |

---

## 2. Desktop launcher (`Tools/CcfUnifiedLauncher/**` at 300d6796)

### 2.1 `ccf-walk-rack-3d` handling — VERIFIED

- Accepted only from the page's own origin (`RackWalk.cs:30`); fields allowed exactly `type, bridgeUrl, rackIndex,
  observeOnly, walkKind`, no duplicates, nothing else (`:11`, `:39-41`).
- `type` must equal `ccf-walk-rack-3d`; `bridgeUrl` must equal `<session root>api/unity-bridge/` exactly; `rackIndex` a
  non-negative integer (`:49-54`, `:62`).
- **Only a literal JSON `false` enables marking**; missing or malformed `observeOnly` stays observe-only (`:56-58`).
- `walkKind` is matched on raw JSON text to one of two constants; anything else is dropped (`:72-77`). Page text never reaches
  the command line (`:70-71`).

### 2.2 Exact CLI flags passed to `UnityPlayer/CCF.exe` — VERIFIED (`RackWalk.cs:79-85`, `Children.cs:16`)

| Owner's name | Actual | Present |
|---|---|---|
| `--ccf-bridge-url` | `--ccf-bridge-url=<bridgeUrl>` (single argument with `=`) | yes |
| `--ccf-bridge-rack` | `--ccf-bridge-rack=<int>` | yes |
| `--observe-only` | `--observe-only` (only when observe-only) | yes |
| `--ccf-walk-kind=intro\|rack` | `--ccf-walk-kind=intro` or `--ccf-walk-kind=rack` (omitted when unrecognised) | yes |

Order: url, rack, observe-only, walk-kind. Tests pin these (`Launcher/Tests/WalkChecks.cs:101-135`, `Tests/Program.cs:148`;
`smoke.ps1:143-148`). Unity reads the same names (`RackSession.cs:13-14`, `WalkTheStand.cs:8-14`). Unity rejects a bare flag
without `=` and duplicates (`RackSession.cs:62-72`).

### 2.3 Focus / restore / crash recovery — VERIFIED

- One walk at a time; a second request returns `Busy` and best-effort cancels its own registration without touching the running
  walk's lease (`Children.cs:29-33`; `WalkRegistration.cs:43-54`).
- After the player exits, `ReturnToMap` restores minimised state, re-applies the pre-walk fullscreen/windowed mode, brings any
  open message box to front, then refocuses the WebView (`Home.xaml.cs:106-126`).
- Exit code 0 → `Returned`; non-zero → "The 3D woodland closed unexpectedly. Check the map before continuing."
  (`Home.xaml.cs:93-103`; `Children.cs:49-50`). Missing build/start failure have their own messages (`:96-97`).
- Crash recovery: `WalkRegistration.ReleaseAsync` always runs on exit and posts `walk/cancel` (with `Origin`) only if the
  registered walk is still current (`Children.cs:52-61`; `WalkRegistration.cs:43-64`); the page's poll then sees `cancelled`
  and re-reads (`walk.js:162-179`).
- Closing the desktop window during a walk asks first ("Closing the simulator ends the walk…") (`Home.xaml.cs:264-291`).
- Unity side of window close: a ~1.45 s budget, staged-mark submit capped to ≈0.35 s of extra batches, then quit
  (`StandaloneSessionMenu.Bridge.cs:35-42`, `:68-76`; `RackSession.cs:97-107`, `:203-206`). VERIFIED.

### 2.4 The "two leftover GitHub account links" — located

- **NOT FOUND** anywhere under `Tools/CcfUnifiedLauncher/**` (grep for `github` at 300d6796 returns nothing).
- **FOUND** two distinct account-bearing URLs (GitHub blob links on the owner account; path shapes `<owner>/CCF/blob/review/multi-p1-661-…/…md` and
  `<owner>/CCF/blob/docs/multi-p1-641-661-…/…md`) in:
  - `Tools/MultiRackSitkaP1Lab/src/Core/TrustTables.cs` lines **59, 60, 65, 66, 71, 72, 105, 106** (fields `ReviewRef` and
    `ManagerAcceptanceRef` of four trust records);
  - `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Program.cs` lines **192-193** (constants `Review661`, `Verdict641`, asserted at
    `:201-202`).
- They are not shown in the player UI; they feed `OriginalTrustTable.Digest()` / `DerivedCatalog.Digest()`
  (`TrustTables.cs:79-88`, `:113-120`), printed only by the CLI (`Lab/src/Cli/Program.cs:44`, `:53`). **VERIFIED.** Scrubbing
  them changes those two digests; no save or source token reads them (grep). **INFERRED (no save impact).**
- Other GitHub-host strings in the Ui tree are third-party licence/provenance credits (font OFL files, three.js provenance) and
  must stay. **VERIFIED.**
- Interpretation recorded as an open decision: the owner's "launcher" wording may mean "the shipped Windows package", which
  embeds the Core assembly. Lane B is given the scrub; see spec 04.

---

## 3. Unity (bark-paint branch `2e156ee5`)

### 3.1 Aiming and hover bar — VERIFIED

- Aim: `Physics.Raycast` from the main camera forward, **4 m** max, against one `CapsuleCollider` per stem (radius = DBH/200,
  full stem height) (`RackStand.cs:243`, `:134-137`). Reticle shown only when not observe-only (`RackWalkHud.cs:19`;
  `StandaloneSessionMenu.Bridge.cs:46`).
- **Two-line bar** (`RackWalkHud.cs:51-77`): line 1 = species name, "Rack N · Tree M", and a badge (Crop Tree / Habitat /
  Marked to Fell / Approved Fell, with "· Staged" while unconfirmed); line 2 = key/verb chips. With no tree aimed: "Rack N" and
  "View only" / "Work Plan approved · View only" / "N changes staged" (`RackStand.cs:270-276`).
- `E` toggles a pinned inspection card: Height, DBH, Crown radius, plus "Standing dead" / "In the 25 m buffer" notes
  (`RackStand.cs:248`, `:295-306`). No stem form, vigour, defect or competitor data (not in snapshot; G-B6).

### 3.2 Input bindings — VERIFIED (New Input System `Keyboard.current`)

| Key | Behaviour | Evidence |
|---|---|---|
| `C` | Toggle Crop Tree (press again removes) | `RackStand.cs:255`, `:229` |
| `H` | Toggle Habitat Tree | `RackStand.cs:255` |
| `X` | Toggle Pending Fell | `RackStand.cs:256` |
| `Backspace` | Clear any mark | `RackStand.cs:256`; `StandaloneSessionMenu.Bridge.cs:107` |
| `U` | **Not bound** for marking. `ForestPlayer` reads `U` as "uproot", which walk-the-stand mode forces off. | `ForestPlayer.cs:266`, `:269` (NOT FOUND as clear) |
| `E` | Inspect / close card | `RackStand.cs:248` |
| `Esc` | Opens/closes the pause card in walk-the-stand mode | `StandaloneSessionMenu.cs:80-84` |
| `F10` | Same as Esc (pause card) | `StandaloneSessionMenu.cs:80` |
| `F5`/`F9` | Notice "Use Management to save or load this woodland." | `RackStand.cs:249-253` |

Pause card exits: "Continue to Management" (intro observe walk), "Return to Management" (rack walk), "Quit" (no bridge)
(`StandaloneSessionMenu.Walk.cs:206-219`). Rack controls list X/C/H/Backspace/Esc (`StandaloneSessionMenu.Bridge.cs:102-109`).
The marking keys are hard-coded `Keyboard.current.xKey` etc., not an `InputActionAsset`, so they are **not rebindable** today.
**VERIFIED.**

### 3.3 Observe-only gating — VERIFIED

`WalkTheStand.ObserveOnly` = presence of `--observe-only` (`WalkTheStand.cs:8-9`); `RackSession.ObserveOnly` starts from it and
can only be raised by the snapshot (`RackSession.cs:18`, `:276-280`). `Press()` returns nothing when observe-only or approved
(`RackStand.cs:226`), and `Submit()` is skipped (`RackSession.cs:305`). Observe-only walks open with a welcome card whose copy
says "Tree marking in 3D is temporarily disabled/unavailable…" (`StandaloneSessionMenu.Welcome.cs:10-16`).

### 3.4 Trunk-fit bark paint — VERIFIED (`RackPaintMarks.cs`, `MARKING-SCHEME-REF.md` from `dc825604`, extended in `2e156ee5`)

| Mark | Paint | Height | Coverage / count | Colour (linear RGB) | Evidence |
|---|---|---|---|---|---|
| `CropTree` | Blue horizontal ring band (~32 % of a 28 cm tile ≈ 9 cm tall) | **2.0 m** | Full circumference, 4 repeats | (0.08, 0.52, 1.0) | `:148`, `:150`, `:298`, `:333` |
| `HabitatTree` | White triangle outline | **1.5 m** | **3** sides below 30 cm DBH, **4** at/above | (0.97, 0.96, 0.90) | `:147-150`, `:299`, `:334-335` |
| `PendingFell` / `ApprovedFell` | Orange diagonal slash | **2.0 m** | 2-4 repeats (≈22 cm circumference per repeat) | (1.0, 0.36, 0.035) | `:148-149`, `:260-269`, `:295`, `:300`, `:336` |

Slash angle (INFERRED by geometry, not measured): the stroke spans 70 % across and 62 % up its tile (`:325`, `:336`). Tile
height is `min(28 cm, 1.1 × tile width)` (`:268`), so the angle from vertical is **≈ 45.7°** wherever the stem circumference at
2 m is up to about 1.02 m (≈ 32 cm diameter). On thicker stems the tile height stays 28 cm while tile width grows, so the slash
leans further (≈ 50° at 1.2 m circumference, ≈ 58° at 1.57 m). The owner's "45-48°" holds for typical Scenario 1 stems, not
for every stem. Source conventions (Pro Silva Ireland, printed pp. 84-87) and the owner's mapping are documented in
`Docs/Handoffs/Unity-CCF-Paint-Marks-20261218/MARKING-SCHEME-REF.md` at `2e156ee5`. **VERIFIED (doc).**

### 3.5 `ade44801` skip-and-log fallback — VERIFIED

`Apply()` wraps the whole fit in `try`; on any failure it destroys the partial patch and calls `Skip(reason)`, which logs
**one warning per distinct reason** ("Skipping bark paint. <reason> The tree mark still applies.") and returns `null`, leaving
the walk and the staged mark intact (`RackPaintMarks.cs:115-143`). Unsupported GPU readback is one such reason (`:122-123`).

### 3.6 What live add/remove needs to avoid hitching — INFERRED from VERIFIED code

- First paint on each new bark mesh does a **synchronous** `AsyncGPUReadback…WaitForCompletion()` of the vertex and index
  buffers (`RackPaintMarks.cs:40-47`), cached per `(Mesh, submesh)` (`:162-164`). A first-time mark on an uncached form can stall
  the frame. Pre-warm every form's bark cache during the loading bar (the loader already yields at `RackStand.cs:42-72`).
- Each paint builds a new `Mesh` by scanning all bark triangles of the model (`:204-291`) and edits the `LODGroup` (`:181-195`).
  Cheap per tree but not free; cache fitted patches per (form, mark, scale) or keep paint per tree and toggle visibility.
- Pigment materials and spray textures are cached per mark (`:293-310`); no per-press texture work after the first.
- Network: a per-action `proposals` call must be **off the main thread** (Unity already uses `async` HttpClient,
  `RackSession.cs:89-125`) and must never block input; paint optimistically, confirm on reply (spec 02).

---

## 4. Tutorial — Scenario 1 50-year journey (at 300d6796)

### 4.1 Structure and persistence — VERIFIED

- Lessons: `controls`, then Scenario 1 Stages 1-5, then two parked cards (`Ui/multi/tutorial/curriculum.js:19-20`).
- Starter woodland: 40 × 40 m (0.16 ha), 2 racks, pure Sitka, age 25, 1 800 stems/ha, seed 20261130, Money off, storms off
  (`lessons/01-reading-releasing.js:29-33`). Every gated step also requires `woodlandIsStarter` (`checks.js:257-267`).
- Progress is browser-local, key `ccf.multi.tutorial.v1`, never in a saved game (`persistence.js:1-12`); the desktop app
  mirrors that key into its `preferences.json` (`Launcher/Core/Preferences.cs:7`, `:11`).
- Checks are pure functions of engine data plus a baseline captured at step start (`checks.js:643-690`); `all`/`any`
  composition; unknown ids fail closed.

### 4.2 Where 3D walks occur — VERIFIED

| Walk | Trigger | Rack | observeOnly | walkKind | Evidence |
|---|---|---|---|---|---|
| Opening (intro) walk | Begin Scenario 1 / Restart → once the fresh starter woodland is open | 0 (Rack 1) | **true** | `intro` | `runner.js:1568-1590`, `:1631-1641`; `walk.js:216-229`, `:245`, `:253`, `:290` |
| Walk This Rack in 3D | `#walk-rack` button in the map overlay | selected rack | **true** | `rack` | `multi.html:550`; `walk.js:266-267`, `:253` |

No lesson step references a 3D walk (grep `3D` in `tutorial/lessons/*.js` returns nothing). **VERIFIED.** Without the desktop
host (`window.chrome.webview`), the intro walk is silently skipped and Scenario 1 simply begins; the rack button says "To walk a
rack in 3D, please open the unified desktop app (CCFSimulator.exe)." (`walk.js:226-235`). **VERIFIED.**

### 4.3 Step-by-step inventory with exact gates — VERIFIED (`lessons/*.js`, `checks.js`)

All gated steps are `all: [woodlandIsStarter, …]` unless noted. `read` steps advance with Continue.

**Stage 1 — First Thinning & Habitat Trees (Year 0-4)**, `01-reading-releasing` (`01-reading-releasing.js:60-264`)

| Step id | Kind | Prompt | Gate |
|---|---|---|---|
| `camera` | read | Learn to move around the woodland. | — |
| `observe` | read | Check the stand numbers and select a tree. | — |
| `trees` | read | Inspect a tree up close. | — |
| `crop` | action | Pick your first Crop Tree in Rack 1. | `cropTreeCountIncreased{rack:1}` (a Crop id new since baseline in Rack 1) |
| `competitors` | action | Read the neighbours crowding your Crop Tree. | `competitionShownForCropTree` (engine competition report on screen for a Crop Tree) |
| `mark` | action | Propose your first release | `rack1CropsQueued{min:1}` (≥1 Rack 1 Crop Tree with a linked rival queued/executed) |
| `habitat` | action | Keep one tree as a Habitat Tree. | `habitatTreeCountAtLeast{min:1}` |
| `rack1-framework` | action | Draft releases across the rest of Rack 1. | `rack1CropsQueued{min:4}`; shows FAST_RHYTHM |
| `rack2-thinning` | action | Add Rack 2 to the same draft Work Plan. | `rack2FellsQueued` |
| `prune` | read | Optional pruning in the Work Plan | — |
| `thinning-execute` | action | Approve and execute both racks at once. | `rack1CropsReleased{min:1}` + `rack2ThinningExecuted` + `workPlanEmpty` |
| `advance1` | action | Advance to Year 4 … | `yearAtLeast{4}` |
| `growthResponse` | read | Read the Visual Review Snapshot. | — |

**Stage 2 — Growth Review & Follow-up Thinning (Year 4-8)**, `s1-02-second-thinning` (`:267-361`)

`review` read · `competitors` action `competitionShownForCropTree` · `wave2` action
`cropTreesMarkedAndReleased{minCrop:1,minFells:2}` · `execute` action `fellExecutedSinceBaseline` + `workPlanEmpty` ·
`advance2` action `yearAtLeast{8}`.

**Stage 3 — Early Underplanting with Beech (Year 8-12)**, `02-bringing-on-next-generation` (`02-next-generation.js:51-166`):
`compare1` read · `regen-lens` read · `inspect-gap` read · `choose-planting` action `broadleafPlantQueued` ·
`review-plant-plan` action `plantingCompletedSinceBaseline` · `advance-regen` action `stageThreeReviewComplete` ·
`inspect-young-trees` read · `chapter2-complete` read.

**Stage 4 — Expanding Light & Introducing Oak (Year 12-24)**, `s1-04-expanding-light` (`:169-279`):
`cycle-rhythm` read · `wave3` action `fellExecutedSinceBaseline` (+…) · `plant-oak` action (`any` planting checks) ·
`execute-oak` action `plantingCompletedSinceBaseline{sessile-oak}` · `advance1` `yearAtLeast{16}` · `quiet-review` read ·
`advance2` `yearAtLeast{20}` · `finalReview` `yearAtLeast{24}`.

**Stage 5 — Reaching the 50-Year Woodland (Year 24-50)**, `s1-05-fifty-year-woodland` (`:282-…`):
`long-view` read · `advance1` `yearAtLeast{36}` · `understorey` read · `finalReview` `yearAtLeast{50}` ·
`historyOpen` `historyOpened` (no starter check) · `compare-0-50` read.

### 4.4 Shortcut rows — VERIFIED

`FAST_RHYTHM` (`01-reading-releasing.js:44-53`): Tab → step to next candidate; C or right-click → Retain as Crop Tree;
1-5 → pick rivals to fell; Spacebar → add rivals to draft Work Plan; Shift+Tab → go back. Shown once, in `rack1-framework`.

### 4.5 Tutorial-specific gaps for 3D marking

| # | Gap | Label |
|---|---|---|
| G-T1 | `rack1CropsQueued`/`rack1CropsReleased` depend on `rack1ReleaseLinks`, built only from 2D competitor batches (`checks.js:392-407`); 3D Fell marks never form links. | VERIFIED code / INFERRED effect |
| G-T2 | `cropTreeCountIncreased{rack:1}` and `habitatTreeCountAtLeast` read engine view/summary and **would** be satisfied by 3D marks after the return re-read. | INFERRED |
| G-T3 | No tutorial step, check or copy references a 3D walk; no "returned from walk" event is exposed to the runner beyond the receipt. | VERIFIED |
| G-T4 | Intro walk is observe-only by design and its welcome text says marking is unavailable. | VERIFIED |

---

## 5. Observation outside scope (not acted on)

`Lab/tests/walk-rack/walk.test.mjs` expects `walkSummary` with no changes to return "Returned from 3D walk — no new marks staged",
but `walk.js:10` returns only the title in that case. The test may therefore fail at 300d6796. **INFERRED — not run (no Node).**
Reported for Lane A/D owners; this audit changes no code.
