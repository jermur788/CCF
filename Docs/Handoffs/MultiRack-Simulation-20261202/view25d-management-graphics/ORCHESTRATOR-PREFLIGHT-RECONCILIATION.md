# ORCHESTRATOR PREFLIGHT RECONCILIATION — Angled 2.5D management graphics

**Task:** CCF-2D-25D-MARKERS-20261202 (MG-01…MG-13)
**Date:** 2026-12-02, ~13:50 UTC
**Orchestrator:** `opencode-go / deepseek-v4.1-flash` (T3 Code session `a99e03c0`, full-access runtime, coordination only)
**Handoff read:** `05f04be6a00bd0839290a06aa3b3d0a54c422d6e` — `Docs/Handoffs/MultiRack-Simulation-20261202/view25d-management-graphics/ORCHESTRATOR-IMPLEMENTATION-HANDOFF.md`
**Spec package read:** the four linked files at the same SHA (hashes below)

## 0. Verdict

**PREFLIGHT COMPLETE — NOT READY — `BLOCKED, NOT DISPATCHED`.**
No worker was launched. No source, spec, coordination or protected file was written. No merge, integration or acceptance is claimed.

Two independent authority blockers and one reservation blocker prevent production:

| # | Gate | Blocker | Owner |
|---|---|---|---|
| 1 | `spec` | The four-file spec package is **DRAFT**; only the owner visual direction is approved. | 2D Manager / owner |
| 2 | `workspace` + `dependencies` | No **approved combined base** exists that contains both the 2.5D view and the merged full-screen layout. | 2D Manager |
| 3 | `approvals` | No 2D Manager approval of the quartet and no **sole source reservation / claim** for the implementation paths. | 2D Manager |

Blocker IDs: `blk-3af9549bf54a1c6b` (spec), `blk-582e76842a5b76dd` (workspace/dependencies), `blk-efa1877ef41d6db2` (approvals).
Ledger: `orchestration/routing-ledger.jsonl` in this evidence root (portable fallback; no Runtime routing service exposed).

The owner-approved visual direction (Crop Tree A: soft gold halo + C; Competitor A: fine straight lines; optional crown transparency, opaque default; all other mockup cues; no further visual feedback) is **not reopened** here. It is already encoded in MG-01…MG-13.

## 1. What was verified (read-only, exact refs)

| Fact | Evidence |
|---|---|
| Spec/handoff branch head | `docs/multi-2d-view25d-management-graphics-20261202-v1` = `05f04be6`, 2026-12-02 13:37:09Z |
| Spec status | `spec.md` line 2: "DRAFT — owner visual direction APPROVED; exact production specification approval and ownership release pending" |
| Shared 2D trunk head | `origin/integration/2d-sim` = `19a35db0`, 2026-12-02 09:37:57Z ("softer crop-tree gold ring 0.46 opacity") |
| 2.5D asset source witness | `feat/multi-2d-threejs-25d-realistic-assets-v3` = `cdedf5a`, 2026-12-02 12:50:54Z |
| V3 code review | **APPROVED** on code `91ea9a59` by `antigravity / gemini-4-neon` (0 blocking / 0 major / 1 minor N1, docs-only, corrected by `cdedf5a`) |
| Full-screen layout | `feat/multi-2d-fullscreen-map-layout-20261201-v1` `e5e01132` **is merged** into trunk; spec R1–R7 intact |
| 25D view location | `…/map/view25d/` exists **only** on V3. Absent at trunk `19a35db0`. |
| Divergence | V3 vs trunk: 14 ahead / 32 behind; merge-base `468079dd` |
| Merge probe | `git merge-tree` reports *changed in both* for exactly `main.js`, `multi.css`, `multi.html`; conflict hunks in two of them |
| Full-screen sync branch | `feat/multi-2d-view25d-fullscreen-sync-20261202-v1` absent from GitHub `ls-remote` **and** every local ref/worktree (404 confirmed, not merely unpushed here) |
| Lane E UI redesign | `fa37f50f` **APPROVED** by Neon round 2 at 13:14Z on base `19a35db0`; **not merged**; rewrites the same shared surface (`main.js`, `multi.css`, `multi.html`, `renderer-svg.js`, `minimap.js`, `api.js`, `commands.js`, panels, `contract.js`) |
| Local 2D lanes | 21 registered 2D worktrees, all **clean**; none holds V3, trunk or a sync branch |
| Live coordination | `active-tasks.md` at trunk has **no December entries** (last maintained 2026-11-18); no live lock covers these paths |
| Issue board | No issue updated since 2026-12-01; no claim issue exists for this task |
| Prototype HTML | `CCF-angled-map-visual-review.html` not present in repo or local storage; owner may attach it. Not a runtime dependency (spec §Source). |
| Context | Latest trunk commit touching canonical context sources = `62e39ec` (2026-11-12). **Manager must repin** before production. |

### Hashes of the authority documents inspected

```text
cda4754229e9a290  specs/multi-2d-view25d-management-graphics-v1/spec.md
cb8fbb9702731bbd  specs/multi-2d-view25d-management-graphics-v1/plan.md
f6f3fed06264a6c8  specs/multi-2d-view25d-management-graphics-v1/tasks.md
5313f8f738443e11  specs/multi-2d-view25d-management-graphics-v1/checklists/requirements.md
b9870f431b0e7661  Docs/Handoffs/.../view25d-management-graphics/ORCHESTRATOR-IMPLEMENTATION-HANDOFF.md
7a85d8093f1d8388  Docs/Handoffs/.../view25d-realistic-assets/INDEPENDENT-REVIEW.md (V3)
22fa2f93897c89a6  Docs/Handoffs/.../ui-redesign/INDEPENDENT-REVIEW.md (Lane E r2)
```

## 2. The base problem, stated exactly

The task needs a base that has **both**:

1. the functional 2.5D Stand View with realistic assets (V3), and
2. the merged full-screen map-first layout (trunk R1–R7) whose framing MG-07 must preserve.

Neither branch has both. V3 forked at `468079dd`, before the full-screen layout merged; it has not received the 32 trunk commits since (tutorial flow, floating tutorial, crop-ring opacity, and more). A merge is not mechanical:

- trunk rewrote the three shared files heavily (`multi.html` +217/−198, `multi.css` +218/−36, `main.js` +392/−47);
- V3 added the renderer switch and 2.5D host to the same three files (`main.js` +139/−2, `multi.html` +6, `multi.css` +12/−1);
- `git merge-tree` confirms conflicts in `main.js` and `multi.html` and a merged-with-changes `multi.css`.

This is precisely the work the missing `fullscreen-sync` branch was meant to do. It has not been done anywhere, so **any base I name today would be invented**, which the plan forbids ("Do not merge to main or shared trunk to manufacture a base").

Lane E (`fa37f50f`) makes the choice time-sensitive: it is approved and unmerged, and it rewrites the same files. Cutting a base before Lane E lands would force a second, larger re-sync and could invalidate Neon's qualification.

## 3. Readiness gate matrix

| Gate | Status | Evidence / reason | Actor |
|---|---|---|---|
| `spec` | **BLOCKED** | Quartet is DRAFT at `05f04be6`; plan: "no implementation authority until spec package APPROVED". Only visual direction approved. | 2D Manager / owner |
| `dependencies` | **BLOCKED** | Prerequisite = an authorised V3↔trunk sync (and Lane E ordering). V3 approved but unmerged; sync branch absent. | 2D Manager |
| `custody` | **UNKNOWN** | No worktree, no lease, no registered claim for this task. Cannot be created against an unknown base. | Orchestrator after release |
| `lease` | `NOT REQUIRED` | No Unity; no machine-wide Unity lock needed. Source lane lease still to be registered at release. | Orchestrator |
| `workspace` | **BLOCKED** | No approved combined base SHA. Files volume at 98% (9.0G free) also constrains where a worktree may live. | 2D Manager |
| `approvals` | **BLOCKED** | No quartet approval; no sole-source reservation; no claim issue ID. | 2D Manager |
| `transport` | **VERIFIED** | `claudeAgent / claude-opus-5-5` (child + cross-provider, effort `high` available); `antigravity / gemini-4-neon` for review; local .NET 10.0.114, Node 26.13.1, Python 3.12.3, Chromium + Playwright `chromium-1223`. | Orchestrator |
| `packet` | **VERIFIED (prepared)** | Implementation and review packets written; see §5. | Orchestrator |
| `protected` | **VERIFIED** | `main` `bdeb6a32` untouched; no Unity; `assets/**`, `vendor/**`, embedded tree payload, prototype and other workers' branches excluded. | Orchestrator |

`UNKNOWN` is never treated as `VERIFIED`. Implementation dispatch therefore maps to **`BLOCKED, NOT DISPATCHED`**, not `PREPARED, NOT DISPATCHED`.

## 4. Decisions needed to release (answer these and I can dispatch)

1. **Spec approval.** Approve the exact quartet at `05f04be6` (`cda47542…`, `cb8fbb97…`, `f6f3fed0…`, `5313f8f7…`), or return the required changes and a new SHA. DRAFT cannot be self-approved by the orchestrator or the implementer.
2. **Combined base.** Designate one:
   - **(a)** merge Lane E `fa37f50f` into trunk first, then sync V3 `cdedf5a` onto that trunk → name the resulting SHA; or
   - **(b)** sync V3 onto trunk `19a35db0` now and accept a second re-sync after Lane E; or
   - **(c)** another exact base you name.
   Also say **who owns the sync merge** (it is integration work, not part of MG implementation) and whether the sync branch may be created as `feat/multi-2d-view25d-fullscreen-sync-20261202-v1`.
3. **Ordering.** Does Lane E land on trunk before this base is cut? (Recommended: yes, to avoid a double re-sync.)
4. **Sole source reservation.** Grant exclusive write ownership of `…/map/view25d/geometry.js`, `…/map/view25d/adapter.js`, narrowly necessary `multi.html` / `multi.css`, and new `tests/view25d-management-graphics/**`; allocate a claim issue ID. `main.js`, `contract.js`, `renderer-svg.js`, `main.js`, csproj and `MultiRoutes.cs` stay read-only (any need is a scope stop).
5. **Context repin.** Confirm or replace the observed context stamp `62e39ec`.
6. **Worktree roots.** Confirm `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-View25dGraphics-20261202` (writer) and `…-Review-20261202` (read-only reviewer). `/media/jer/Files` has 9.0G free, so worktrees go on ZX20 and durable evidence on Files stays small.
7. **Prototype (optional, not blocking).** Attach `CCF-angled-map-visual-review.html` if you want the implementer to consult it; the spec remains the authority and the file is never a runtime dependency.

## 5. Prepared packets (not authorised for dispatch)

### 5.1 Opus 5.5 — sole implementation writer

```text
TASK PACKET — PACKET PREPARED — NOT AUTHORIZED FOR DISPATCH
PROJECT: CCF (standalone Multi 2D lab, /multi only)
MANAGER: 2D Manager
ROUTING: T3 Code / claudeAgent / claude-opus-5-5, effort high
BASE: <PENDING decision 2 — exact combined SHA>
CONTEXT COMMIT: 62e39ec (observed; confirm per decision 5)
TASK CLASS: SPEC REQUIRED
SPEC: CCF-2D-25D-MARKERS-20261202 — status must be APPROVED before start
LANE: /media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-View25dGraphics-20261202
BRANCH: feat/multi-2d-view25d-management-graphics-20261202-v1
ROLE: Primary (sole writer)
UNITY REQUIRED: No
GOAL: Ship MG-01…MG-13 management graphics in the existing Three.js angled 2.5D Stand View without changing simulation, trees, layout or assets.

WRITE ALLOWLIST (relative to Tools/MultiRackSitkaP1Lab/)
- src/Ui/multi/map/view25d/geometry.js — handwritten marker/ground sections only; the generated embedded asset block is untouchable
- src/Ui/multi/map/view25d/adapter.js
- src/Ui/multi/multi.html and src/Ui/multi/multi.css — only narrowly necessary 2.5D control/pill changes
- tests/view25d-management-graphics/** (new)

READ-ONLY / MUST NOT CHANGE
- renderer-svg.js, map/contract.js, main.js, store.js, api.js, commands.js, panels/**, other tests
- src/Ui/SitkaP1.Ui.csproj, src/Ui/MultiRoutes.cs (no new runtime module, no route/resource registration)
- view25d/assets/**, view25d/vendor/**, generated embedded tree payload, meshes, LODs
- Core, engine/API/save, Unity, main, Windows, all other workers' branches
- Owner-approved visual decisions (Crop A, Links A, optional crown transparency) are settled

IMPLEMENTATION ORDER: MG-01–07, then MG-08–10, then MG-11–13 + targeted tests.
VERIFICATION TIER: Tier 1 during implementation (compile/import, targeted 25D smoke, representative deterministic fixture).
STOP AND ASK IF
- an authoritative field MG-01…MG-13 needs is missing from the frame/payload (blocker, never JS simulation);
- the engine payload contradicts the seedling-free Spot Clear fixture;
- a change would need main.js, csproj, MultiRoutes or a new module;
- the approved base cannot carry the full-screen framing (MG-07).

HANDOFF: exact HEAD, allowlist diff, commands/results, both viewports, screenshots + hashes, known gaps; stop writing while Neon reviews.
```

### 5.2 Neon — independent Tier 2 qualification

```text
REVIEW PACKET — PACKET PREPARED — NOT AUTHORIZED FOR DISPATCH
PROJECT: CCF
ROUTING: antigravity / gemini-4-neon (same family as the V3 and Lane E reviews)
ROLE: Reviewer — read-only, no repairs, no merge
WORKTREE: /media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-View25dGraphics-Review-20261202
CANDIDATE: exact Opus HEAD (never a moving branch)
BASE: the same approved combined SHA the implementer used
SCOPE: MG-01…MG-13 + the checklist, at 1920×1080 and 1280×720, colour and greyscale
REQUIRED
- gold halo 0.46/1.0, C marker, same-ID trees across racks do not share selection
- true 10 m radius ground circle on flat and slope; no JS eligibility
- authoritative competitor links only, normal/pending/approved distinct
- white brackets, species-first hover, no raw IDs, click vs drag
- real Fell/Prune pending→approved→execute/advance/reload, authentic stump/log/history, no mutation at approve
- opacity control opaque default, reversible, asset + fallback/LOD, pick identity unchanged, no material leak
- rack borders and 5/10 m scale, full-screen framing intact at both sizes
- 2.5 m undergrowth cells clipped to real polygons; Spot Clear 0.564 m; shelter active vs expired (7/8 yr)
- greyscale readability; no colour-only state; no overlaps or misattributed badges
- renderer contract, 2D first-load lazy, switch preserves state, fallback, offline local-only, console/network clean
- ≥1,300-tree representative case with actual count, hardware/browser, frame timings, draw/instance/DOM counts vs baseline
- diff inside the released allowlist; assets/vendor/tree payload/main/Core untouched
VERDICT: APPROVED / NEEDS CHANGES / REJECTED with evidence paths, commands and hashes.
NOT RUN must be reported as NOT TESTED. Repair returns to Opus; Neon retests the new exact commit.
```

## 6. Capacity, context and resource record

| Item | Observed |
|---|---|
| Orchestrator | `opencode-go / deepseek-v4.1-flash`, variant `high`, T3 full-access runtime |
| Implementation route | `claudeAgent / claude-opus-5-5`, effort `high` (values low→ultrathink), child + cross-provider capable |
| Review route | `antigravity / gemini-4-neon`, child capable; prior V3/Lane E reviews used the same family |
| Disabled providers | `codex_c75d8114…` (OpenAI B), `claudeAgent_claude_b_pro`, `cursor`, `grok`, `fx`, `kiro`, `muse`, `pi` — not usable |
| Toolchain | .NET 10.0.114, Node v26.13.1, Python 3.12.3, Chromium, Playwright `chromium-1223` |
| Disk | `/media/jer/Files` 9.0G free (98%); `/media/jer/ZX20` 195G free |
| Agents launched | 0 (no dispatch) |
| Context consumed by preflight | handoff + quartet + V3 review + Lane E review + manager verdict + git ref/merge inspection |

## 7. What this report does not do

- It does not approve the spec, choose the base, grant ownership, merge, integrate or accept anything.
- It does not reopen Crop Tree Style A, Competitor Style A or crown transparency.
- It makes no claim about runtime behaviour; nothing was run.
- It does not touch `main`, Unity, `assets/**`, `vendor/**`, the prototype or another worker's branch.

## 8. Next action

Return decisions 1–6 to this orchestrator. On receipt: register the claim and ledger, cut the approved base, dispatch Opus 5.5 once, then Neon Tier 2 on the exact candidate, and publish `OPUS-IMPLEMENTATION-RESULT.md`, `NEON-INDEPENDENT-QUALIFICATION.md` and `ORCHESTRATOR-RESULT.md` beside this file.
