# CCF Agent Entry Point

Task packet wins over this file. Read it first.

## Never break these

- Use only tools available this session; never claim Unity/Blender/local verification you did not perform.
- Inspect before editing; make the smallest reasonable change.
- Report unrelated changes; preserve user work.
- Never edit `Library`/`Temp`/`Logs`/`obj`/`bin`; never hand-edit generated `.sln`/`.csproj`.
- Preserve `.meta`/GUID relationships; never delete assets unasked.
- Scenes, prefabs, ScriptableObjects, ProjectSettings are single-writer; never resolve YAML conflicts mechanically.
- No new packages, dependencies or LFS without owner approval.
- Frozen baselines (e.g. Scenario One Reference Future v1) stay untouched unless authorised.
- No completion claim without running a verification; state what is unverified.
- Ecological claims need sources; planting trees is not automatically beneficial.
- Push branches; never merge main or a baseline unasked.

## Read on demand

| When | Read |
|---|---|
| Unity / 3D C# work | `Docs/Project/instructions/unity-3d.md` |
| Blender / binary assets | `Docs/Project/instructions/assets-blender.md` |
| Ecology / teaching copy | `Docs/Project/instructions/ecology-teaching.md` |
| Multi-agent dispatch / handoffs | `Docs/Project/instructions/multi-agent.md` |
| Authority and routing policy | `Docs/Project/AgentWorkflow.md` |
| Unity sessions only | `Docs/Project/unity-project-overview.md` |
| Targeted lookup only, never read whole | `Docs/Project/decision-log.md` and `Docs/Project/coordination/active-tasks.md` |

For 2D simulator work skip the Unity-only docs.
