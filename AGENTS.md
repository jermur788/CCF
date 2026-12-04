# CCF Agent Entry Point

Task packet wins over this file. Read it first.
It picks scope within the authority order (user > decision log > current milestone > game brief) and cannot waive owner approval, frozen baselines, asset preservation or the fences below.

## Never break these

- Use only tools available this session; never claim Unity/Blender/local verification you did not perform.
- Inspect before editing; make the smallest reasonable change.
- Report unrelated changes; preserve user work.
- Never edit `Library`/`Temp`/`Logs`/`obj`/`bin`; never hand-edit generated `.sln`/`.csproj` without a specific reason.
- Preserve `.meta`/GUID relationships; never delete assets unasked.
- Scenes, prefabs, ScriptableObjects, ProjectSettings are single-writer; never resolve YAML conflicts mechanically.
- No new packages, dependencies or LFS without owner approval.
- Frozen baselines (e.g. Scenario One Reference Future v1) stay untouched unless authorised.
- No completion claim without running a verification; state what is unverified.
- Ecological claims need sources; planting trees is not automatically beneficial.
- Push branches; never merge main or a baseline unasked.

## Working rules

- State intended files and the smallest change first.
- Explain architecture, save-data or package trade-offs before changing them.
- Check Git status; report unrelated changes before substantial work.
- Write simple C# a learner can maintain; no silent rewrites or speculative whole-loop work.
- Verify observable behaviour, not compilation alone.
- Separate verified facts, assumptions and proposals.

## Read on demand

| When | Read |
|---|---|
| Every task start | `Docs/Project/AgentWorkflow.md` (authority, context commit, worktrees, handoffs); `Docs/Project/current-milestone.md` (scope) |
| When relevant | `Docs/Project/decision-log.md`, `game-brief.md`, `research-index.md` (same folder); targeted sections only, never whole-file dumps |
| Unity / 3D C# work | `Docs/Project/instructions/unity-3d.md` |
| Unity sessions only | `Docs/Project/unity-project-overview.md` |
| Blender / binary assets | `Docs/Project/instructions/assets-blender.md` |
| Ecology / teaching copy | `Docs/Project/instructions/ecology-teaching.md` |
| Multi-agent dispatch / handoffs | `Docs/Project/instructions/multi-agent.md` |
| Live locks, targeted lookup only | `Docs/Project/coordination/active-tasks.md` |

2D simulator work skips only the two Unity-only rows; the authority rows stay in force.
