# CCF Agent Entry Point

Task packet wins over this file. Read it first.
It sets scope within the authority order (user > decision log > milestone > game brief) but cannot waive owner approval, frozen baselines, asset preservation or these fences.

Then read `Docs/Project/instructions/AGENT-QUICK-CARD.md`, the only general startup read.

**STOP: this is the 3D Unity branch. For every Unity or 3D C# task you must also read `Docs/Project/instructions/unity-3d.md` before you change or run anything.** It holds the repository, Unity, serialized-asset and verification rules. Open everything else on demand.

The card also names 2D paths (`Tools/MultiRackSitkaP1Lab`, `Tools/CcfUnifiedLauncher` and the 2D roadmap). They are not on this branch. They live on `integration/2d-sim`; read them with `git show origin/integration/2d-sim:<path>`.

## Never break these

- Use only tools available this session; never claim unperformed Unity/Blender/local verification.
- Inspect before editing; make the smallest reasonable change.
- Report unrelated changes; preserve user work.
- Never edit `Library`/`Temp`/`Logs`/`obj`/`bin`; no hand-editing generated `.sln`/`.csproj` without reason.
- Preserve `.meta`/GUID relationships; never delete assets unasked.
- Scenes/prefabs/ScriptableObjects/ProjectSettings: single-writer; never auto-resolve YAML conflicts.
- No routine edits to tracked `.vscode/settings.json`; use user settings or an external `.code-workspace`.
- No new packages, dependencies or LFS without owner approval.
- Frozen baselines (Scenario One Reference Future v1): untouched unless authorised.
- No completion claim without verification; state what is unverified.
- Ecological claims need sources; planting trees is not automatically beneficial.
- Push branches; never merge main or a baseline unasked.

## Working rules

- **Agent-First Execution (No Manual Multi-Step Runbooks):** Never give the owner multi-step shell commands or fragmented copy-paste checklists for work an agent can execute. Default to one single self-contained agent handoff covering the full workflow end-to-end (including file transfers, verification, diagnostics, docs updates, and encrypted `request_secret` password cards whenever `sudo` is legitimately required). Involve the owner directly only for genuine gameplay, save-file, scope, or safety decisions, physical hardware actions, browser-only clicks with no API, or entering a secret in an encrypted prompt card.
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
| **Every Unity / 3D C# task, before starting** | `Docs/Project/instructions/unity-3d.md` |
| Unity sessions: before relying on how the project is built or verified | `Docs/Project/unity-project-overview.md`; relevant sections only |
| Authority or conflict questions, context commit, worktrees, locks, review gates, integration, handoffs | `Docs/Project/AgentWorkflow.md`; relevant sections only |
| Scope unclear or not set by the packet | `Docs/Project/current-milestone.md` |
| The task touches an accepted, current or open decision | `Docs/Project/decision-log.md`; targeted sections only |
| A choice depends on the long-term player or game vision | `Docs/Project/game-brief.md` |
| Ecology or research context is relevant | `Docs/Project/research-index.md` |
| Starting substantial work, or before reporting a task or lock missing | `Docs/Project/coordination/active-tasks.md`; your own task and files only |

AgentWorkflow owns source authority/conflict rules and multi-agent coordination.

Docs-only work on this branch may skip the two Unity rows. The authority rows stay, on their triggers. 2D simulator work belongs on `integration/2d-sim`, not here.

## Ecology and communication

Keep ecological simulation rules reasonably separate from graphics and controls where that clearly helps maintenance/testing. Do not invent ecological facts: flag assumptions needing research and distinguish established knowledge, simplified simulation rules and deliberate gameplay calibration. Planting trees is not automatically environmentally beneficial. Forestry should create visible consequences for regeneration, canopy, habitat and productivity.

Assume the user is learning Unity/C#. Explain unfamiliar concepts briefly, prefer one clear recommendation over unnecessary alternative architectures, and inspect available project information before asking for it. Distinguish verified facts, assumptions, proposals, actual changes and unresolved questions. Never claim completion without making and verifying the change.

## Blender, binaries and asset production

- Do not assume Git LFS is configured; no LFS/storage-policy change is allowed without approval.
- Before adding large binary asset families, report expected footprint and preserve source/licensing provenance.
- Every substantial asset brief should specify biological/game state, visual purpose/reference, scale, variants, LOD, Unity requirements, biological boundary, performance target, source/licence and acceptance criteria.
- Asset generation is not completion. Completion is: **source asset → Unity import → material/prefab/LOD → representative scene → rendered player review → performance/behaviour check**.

## Multi-agent

No model family permanently owns code, Unity, Blender, assets or testing. Routing restrictions and preferences, including the coordination-only route, are in `Docs/Project/AgentWorkflow.md` (Cost-aware task routing); they are not ownership. Section 4 of the quick card holds the current named models and replaces only the model preference there. Follow the current task packet, context commit and temporary ownership from `Docs/Project/coordination/active-tasks.md` (or the lock state copied into the task packet).

When live GitHub access is available, fetch the current authoritative GitHub copy of `Docs/Project/coordination/active-tasks.md` at substantial task start and before reporting that a task/lock is missing. Do not let a stale or dirty local coordination copy override newer live GitHub state.

The Overall Manager may perform GitHub-native coordination, canonical documentation/specification updates and other bounded inspection-verifiable repository changes directly through connected GitHub tools when the acting route is permitted to implement. Such GitHub edits do not imply local worktree, Unity import, compilation, runtime or rendered verification.

Every substantive implementation, qualification, review, integration or research handoff must have a GitHub-tracked Markdown copy. Large raw evidence may remain in external verification storage, but a local-only handoff is administratively incomplete.

Do not call task-branch work integrated or verified until required integration gates have passed. Permanent Google Drive context mirrors are read-only collaboration copies. Make project-context changes in Git and regenerate mirrors; do not edit permanent mirrors as the source of truth.
