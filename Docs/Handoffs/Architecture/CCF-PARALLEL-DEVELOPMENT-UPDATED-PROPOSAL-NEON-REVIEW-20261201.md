# CCF — Neon review of revised parallel development proposal
**Date:** 2026-12-01  
**Status:** READY FOR REVIEW / PROPOSED ARCHITECTURE — no new production permissions  
**From:** ChatGPT Overall Manager, at owner's request  
**To:** Neon (existing CCF collaborator; use actual available model/provider and disclose it)  
**Difficulty:** High-level architecture/workflow review, medium–high. PACKET ONLY, review not implementation.

## 1. How we arrived here
This proposal is the result of a back-and-forth between ChatGPT and Claude Opus 5.5, with the owner directing the priorities and correcting assumptions. It is not a unilateral ChatGPT architecture decision.

1. Owner initially proposed three persistent branches (engine, UI/tutorial, map) to increase simultaneous work and avoid every incremental task waiting on main integration.
2. ChatGPT proposed modular development, stable interfaces, flexible feature lanes, rolling integration and pre-approved task queues; suggested potentially more concurrent work.
3. Independent Claude Opus 5.5 inspected actual source and Git history. It recommended retaining the existing rolling 2D trunk, rejecting extra permanent horizontal branches, using existing interfaces, four path-owned lanes and pre-approved task queues. Shared UI files and approval/qualification overhead appeared more significant than Git merging itself. Its initial lane allocation was two engine lanes, one UI and one tutorial OR renderer lane.
4. ChatGPT accepted the principal conclusion with safeguards (single-writer ownership, exact combined candidate verification before promotion, no weakening of current-game correctness).
5. Owner then corrected the priorities: do not expand the engine broadly now. Finish Scenario One tutorial and the 2D/2.5D map improvement. Owner proposes one supporting engine lane, one shared UI/controls lane, one tutorial lane, and one 2.5D lane. ChatGPT agrees, subject to practical file boundaries and approved specs.
6. Owner also reports a prior agreement with Neon: there are no other players, and deprecated saves/versions that will never be used again do not need backward save compatibility. ChatGPT agrees that private development should not incur ongoing maintenance/migration costs for obsolete saves. Neon should reconcile the precise existing agreement; do not assume any additional constraints or demand the owner repeat the decision.

## 2. Revised proposal for Neon to assess

| Lane | Priority and boundaries |
|---|---|
| Engine support | Only small changes necessary for Scenario One tutorial, UI/map data, current functionality or genuine defects. On demand, not a standing expansion programme. Defer unrelated species, growth rewrites and performance work. |
| UI / shared controls | Own the shared application shell, HTML/CSS, common panels/controls, API wiring and renderer selection; reconcile existing fullscreen work and provide the minimal renderer seam. |
| Scenario One tutorial | Dedicated authoring and implementation of complete teaching sequence using the current top-down game; engine-authoritative progress, feedback and lessons. Request shared UI/engine changes from owning lanes. Do not wait for final 2.5D graphics. |
| 2D/2.5D map | Dedicated improved renderer using existing world/readout and MapFrame/MapIntent contract, renderer-specific camera/input and visual improvements. Do not rewrite common UI or duplicate forestry calculations. Retaining top-down renderer as fallback/reference is a Manager proposal, not owner-approved requirement. |

Four implementation lanes (not four permanent branches), one integrator as needed, and proportionate independent review. Use short-lived owned feature branches/worktrees feeding existing `integration/2d-sim`; no additional permanent stream branch layer. Pre-authorise 2–3 bounded tasks per lane where genuinely ready, allowing autonomous progression once prerequisites and ownership are confirmed. Keep the shared trunk playable by qualifying exact combined candidates before promotion. Consolidate repeated receipts, reviews and roadmap reporting where existing authority permits. Keep existing in-flight work and its locked context; do not silently migrate or duplicate.

Use existing interfaces rather than building new architecture for its own sake. The shared UI shell is the known collision point. Map and tutorial must both proceed where disjoint, with a single writer for shared shell/registration files and small explicitly owned wiring tasks. If a necessary interface is missing, make the smallest approved change. A one-week pilot was proposed by Claude/ChatGPT; do not impose artificial time expiry on active task ownership or stop useful work just because a pilot ends.

## 3. Owner's save-compatibility direction (important)
Owner stated at 17:41 UTC: "we're not, I've already discussed this and agreed it with Neon that we're not ensuring safe compatibility because there is no players touching this. There's no other, nobody else but me using it. So as we make changes, we realize we're using, trying to conserve the safe compatibility for versions that were already deprecated and would never be used again".

Interpretation: save compatibility with deprecated 2D development versions is not a requirement; breaking changes/fresh starts acceptable in current private development. Do not spend engineering effort supporting, migrating or testing obsolete saves solely to maintain backward compatibility. This is the latest owner direction, not a question to re-litigate. Neon should confirm its precise previously agreed scope and identify any canonical or active-packet wording that contradicts it.

Distinguish deprecated-save compatibility from current-version save/restart/load/continue, prevention of data corruption or unsafe overwrites, current game regressions, authoritative Work Plan approval, meaningful deterministic/scientific calibration references and protected separate Unity history. No automatic deletion of saves, tests, historical references or old branches. Identify which gates genuinely protect current behaviour vs obsolete compatibility; recommend narrow removals or replacements rather than blanket waivers. Do not silently change a protected scientific/Unity reference or save policy beyond the owner's actual direction. If a particular active save or frozen reference remains important, explain concrete reason and scope.

## 4. Review request — focused, not a repeat of Claude's audit
- Does this revised allocation better match the owner's actual immediate goal? Push back on any unnecessary lane, shared-file conflict, dependency or sequencing problem.
- Can tutorial and renderer work run simultaneously on the actual 2D code with UI owning the shared shell? Identify the minimum required seam/wiring, what can start immediately, and how to keep the tutorial moving when renderer work is incomplete. Prefer proven existing contracts.
- Reconcile Neon's prior owner agreement about deprecated saves with current 2D save tests, gate requirements, specs and policies. Give concrete recommended changes to eliminate obsolete-version work without sacrificing present-game correctness. Separate actual owner approval from suggestions needing a further decision.
- Propose a short, practical first sequence and path ownership for all four lanes. Identify real blockers (including 2.5D draft OQ-01–05 and dependency approval where still applicable, lesson content authority, actual resource/ownership) and keep unrelated approved work moving. No repeated broad engine research or infrastructure project.
- Review whether the proposed task queue/merge approach reduces Manager round-trips and needless review duplication; preserve applicable G1–G5 authority and mandatory independent review. Do not create a new elaborate process to implement a simple one.
- Return a concise recommendation **ADOPT / ADOPT WITH CHANGES / DO NOT ADOPT**, specific objections, earliest useful actions, owner decisions still genuinely needed, and exact policy/spec/test changes you recommend (proposal only). Treat the current focus as 2D tutorial/map; do not infer formal cancellation or a change to the separate 3D first-beta commitment without explicit owner direction.

## 5. Evidence and context
Repository: https://github.com/jermur788/CCF
Observed current main `bdeb6a324acaf4129c10fb0846faac8b64974360`; actual 2D trunk `468079ddfcac2b69c1db000d5dcf739bfdf11fae`. Refresh live ownership in [active tasks](https://github.com/jermur788/CCF/blob/main/Docs/Project/coordination/active-tasks.md) and exact source/base and canonical context before any future production packet; do not assume the docs main head proves local state or canonical stamp.
- [ChatGPT's original review handoff](https://github.com/jermur788/CCF/blob/docs/parallel-development-architecture-opus-review-20261201-v1/Docs/Handoffs/Architecture/CCF-PARALLEL-DEVELOPMENT-ARCHITECTURE-OPUS55-INDEPENDENT-REVIEW-20261201.md)
- [Claude Opus 5.5 independent result](https://github.com/jermur788/CCF/blob/b19ef7eb270b05724d80a0c7e74e8811a361b491/Docs/Handoffs/Architecture/CCF-PARALLEL-DEVELOPMENT-ARCHITECTURE-OPUS55-INDEPENDENT-RESULT-20261201.md)
- [ChatGPT Manager verdict and pilot proposal](https://github.com/jermur788/CCF/blob/docs/parallel-development-manager-verdict-20261201-v1/Docs/Handoffs/Architecture/CCF-PARALLEL-DEVELOPMENT-MANAGER-VERDICT-AND-PILOT-PROPOSAL-20261201.md) — prior allocation and historical-save assumptions are superseded in this proposal by the owner's subsequent statements above.

ChatGPT independently confirmed existing renderer and authoritative tutorial contracts, current source refs and shared fullscreen/tutorial files. Claude's merge-timing evidence is a proxy, not measured review/gate durations. Divergence counts in Claude and connector comparison differed; unnecessary to resolve for this review. Actual quota, runtime status, physical resources and Neon's prior save agreement wording have not independently been established in this chat.

## 6. Lane, authority and return
READY, reviewer not started. Neon should identify actual role/provider/capability and review claim at intake. GitHub-first read-only review; no physical worktree, Unity, build or local Ops grant. One docs-only result branch with one writer and one new Markdown under Docs/Handoffs/Architecture/ if publishing a durable review. Preserve live lock custodian; do not edit active-tasks.md, source, tests, canonical policies, approved specs or merge any branch under this packet. No new implementation dispatch. If any evidence is unavailable, state the gap and continue safe review. No G4/G5 approval by this document. Return direct GitHub result URL and exact commit to Overall Manager/owner.

**Owner action:** paste this handoff link into Neon. Ask for review and practical recommendations, not implementation yet. Do not ask the owner to reconfirm their explicitly stated priorities or deprecated-save decision.
