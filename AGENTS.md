# CCF Agent Entry Point

Task packet wins over this file. Read it first.
It sets scope within the authority order (user > decision log > milestone > game brief) but cannot waive owner approval, frozen baselines, asset preservation or these fences.

Then read `Docs/Project/instructions/AGENT-QUICK-CARD.md`, the only general startup read. Open everything else on demand.

## Never break these

- Use only tools available this session; never claim unperformed Unity/Blender/local verification.
- Inspect before editing; make the smallest reasonable change.
- **Reference-First Art Rule (2026-12-30).** Before creating or editing any 3D, 2.5D or UI visual asset, inspect real photographs or reference images supplied or approved by the owner. If none are accessible, STOP and ask the owner for references. Never improvise from text.
- Report unrelated changes; preserve user work.
- Never edit `Library`/`Temp`/`Logs`/`obj`/`bin`; no hand-editing generated `.sln`/`.csproj` without reason.
- Preserve `.meta`/GUID relationships; never delete assets unasked.
- Scenes/prefabs/ScriptableObjects/ProjectSettings: single-writer; never auto-resolve YAML conflicts.
- No routine edits to tracked `.vscode/settings.json`; use user settings or an external `.code-workspace`.
- No new packages, dependencies or LFS without owner approval.
- Frozen baselines (Scenario One Reference Future v1): untouched unless authorised.
- No completion claim without verification; state what is unverified.
- Ecological claims need sources; planting trees is not automatically beneficial.
- Push authorised branches. Under the owner's 2026-12-30 rule, APPROVED non-visual work with passing gates and zero conflicts may auto-merge into its shared integration branch. Stop for owner review on visual work and `main`. Keep baselines protected.

## Working rules

- **Agent-First Execution (No Manual Multi-Step Runbooks):** Never give the owner multi-step shell commands or fragmented copy-paste checklists for work an agent can execute. Default to one single self-contained agent handoff covering the full workflow end-to-end (including file transfers, verification, diagnostics, docs updates, and encrypted `request_secret` password cards whenever `sudo` is legitimately required). Involve the owner directly only for genuine gameplay, save-file, scope, or safety decisions, physical hardware actions, browser-only clicks with no API, or entering a secret in an encrypted prompt card.
- At task start run `Tools/MultiRackSitkaP1Lab/build/ops/preflight-and-reclaim.sh` (20 GB laptop, 18 GB Fedora Unity host). Below floor use `--apply` only through its five gates. Never use `--force` or `rm -rf`. Use `git worktree lock <path>` to keep idle worktrees.
- **Scenario 1 Focus Lock:** work only on Scenario 1 and what it needs until the owner accepts it. Only the owner lifts the lock or dispatches other work.
- **Deep Queues of Tiny Tasks & Shift Staging:** split work into small, separately reviewed tasks and gather approved work on a staging branch or playtest build. Staging is not approval to merge.
- **Real-Path Verification:** check along the player's real route. Never inject progress or hand-edit state to get a pass. Name stand-ins and untested parts.
- **Automated Scenario 1 Golden-Path Gate:** changes that can affect Scenario 1 on the Stand Map must pass `Tools/MultiRackSitkaP1Lab/tests/stage3-checkpoints/golden.mjs` before merging.
- Queue 2-3 independent tasks per machine when available, each on a separate branch with fresh cross-family review. Park blocked work and continue.
- Fix the whole defect class in at most 2 repair rounds per task. If still unapproved, park and report.
- Use blocking commands with timeouts. No sleep or polling loops. Harness jobs with completion notifications are fine.
- State intended files first.
- Explain material architecture, gameplay, rendering, save-data, package or project-structure trade-offs before changing.
- Check Git status before substantial work.
- Write simple C# a learner can maintain; no silent rewrites or speculative whole-loop work.
- Verify observable behaviour, not compilation alone.
- Separate verified facts, assumptions and proposals.

## Read on demand

| When | Read |
|---|---|
| Every task start, after the packet | `Docs/Project/instructions/AGENT-QUICK-CARD.md` (paths, pins, guardrails, current model routing) |
| Authority or conflict questions, context commit, worktrees, locks, review gates, integration, handoffs | `Docs/Project/AgentWorkflow.md`; relevant sections only |
| Scope unclear or not set by the packet | `Docs/Project/current-milestone.md` |
| When relevant | `Docs/Project/decision-log.md`, `game-brief.md`, `research-index.md` (same folder); targeted sections only |
| Unity / 3D C# work | `Docs/Project/instructions/unity-3d.md` |
| Unity sessions only | `Docs/Project/unity-project-overview.md` |
| Blender / binary assets | `Docs/Project/instructions/assets-blender.md` |
| Ecology / teaching / explaining work to the owner | `Docs/Project/instructions/ecology-teaching.md` |
| Multi-agent dispatch / handoffs | `Docs/Project/instructions/multi-agent.md` |
| Live locks (targeted lookup) | `Docs/Project/coordination/active-tasks.md` |

2D simulator work skips only the two Unity-only rows; authority rows stay, on their triggers.
