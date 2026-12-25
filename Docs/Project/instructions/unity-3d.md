# Unity / 3D C# Work Rules

Read when: you are changing Unity project files, 3D C# gameplay code, scenes, prefabs or Unity verification.

## What to read

Start with your task packet and `Docs/Project/instructions/AGENT-QUICK-CARD.md`, then this file. Do not preload the documents below. Open the relevant sections when the trigger applies.

| When | Read |
|---|---|
| Starting substantial work with live Git access | Your own task and files in the live `Docs/Project/coordination/active-tasks.md` |
| Unity sessions: before relying on how the project is built or verified | `Docs/Project/unity-project-overview.md` (verified implementation facts, local verification guidance) |
| Authority or conflict questions, context commit, worktrees, locks (including the Unity lock), review gates, integration, handoffs | `Docs/Project/AgentWorkflow.md` |
| The task touches, or may touch, an accepted, current or open decision | `Docs/Project/decision-log.md` |
| Scope unclear or not set by the packet | `Docs/Project/current-milestone.md` |
| A choice depends on the long-term player or game vision | `Docs/Project/game-brief.md` |
| Ecology or research context is relevant | `Docs/Project/research-index.md` |

AgentWorkflow owns source authority/conflict rules and multi-agent coordination.

## Branch rule

3D work starts from `integration/unity-3d` and returns to it through review. Never merge or push 3D work directly to `main` or `integration/2d-sim`.

## Simulation code on this branch

The card says simulation maths lives only in `Tools/MultiRackSitkaP1Lab/src/Core`. That describes the shared engine on `integration/2d-sim`. Existing simulation code under `Assets/` on this branch stays where it is. The card authorises neither migrating it nor adding new local simulation maths. If a task needs either, get that settled explicitly by the owner or Manager before editing.

## Repository and Unity rules

- Use only tools actually available in the current session.
- Inspect relevant existing files before editing.
- State the smallest reasonable change and the files you intend to touch.
- Explain material architecture, gameplay, rendering, save-data, package or project-structure trade-offs before changing them.
- Do not modify unrelated files. Check Git status and report unrelated changes before substantial work; preserve user work.
- Use Unity 6000.6.0f1 and the packages actually installed.
- Use the New Input System; do not introduce legacy `UnityEngine.Input` unless explicitly requested.
- Keep materials/shaders URP-compatible.
- Do not edit generated folders: `Library`, `Temp`, `Logs`, `obj`.
- Do not manually edit generated solution/project files without a specific reason.
- Preserve `.meta` files and GUID relationships.
- Do not delete assets unless explicitly authorised.
- Prefer built-in Unity features when they adequately solve the problem.
- Avoid unnecessary managers, singletons, service locators, frameworks and dependency injection.
- Write straightforward, descriptive C# suitable for a learner to maintain. Keep scripts focused on one responsibility where practical.
- Avoid premature optimisation. Comments should explain non-obvious reasons, not narrate every line.
- Do not silently rewrite a working system merely because another architecture looks cleaner.
- Do not add packages, Git LFS or external dependencies without approval.
- Do not alter frozen Scenario One Reference Future v1 unless explicitly authorised.
- `.vscode/settings.json` is tracked shared configuration; do not make routine local edits to it.
- If local VS Code settings differ, use user settings or an external `.code-workspace` outside the repo.
- Each Unity worktree has its own `Library`; do not copy/share one between worktrees.
- Build one small, playable improvement at a time. Do not implement a whole loop or speculative multiplayer infrastructure without task scope requiring it.


## Verification

Compilation alone is not sufficient. After changing gameplay:

- run appropriate compiler/test/runtime gates;
- explain exactly what changed;
- give exact Unity test steps or commands;
- state expected observable behaviour;
- report anything not directly verified.

Important behavioural checks include movement/interaction, harvesting a tree only once, correct resource awards and construction consumption, regeneration, and persistent world changes after save/load.

For disposable scripts under `Tools/Verification/`, follow the documented copy/run/remove workflow and ensure no temporary script or generated `.meta` remains under `Assets/ForestPrototype/`.

### Serialized Unity assets

- Scenes, prefabs, ScriptableObjects, ProjectSettings and package/dependency files are high-conflict and single-writer by default.
- Avoid broad reserialization or opening/saving unrelated scenes/prefabs.
- Cloud/code-only workers should not hand-edit Unity YAML unless the task explicitly requires it and the diff can be reviewed.
- Never resolve a Unity YAML/serialized-file conflict mechanically without understanding both sides.
- Keep `.meta` files with their assets and preserve GUID relationships.

### Verification harness warnings

- Inspect a harness before running it; do not assume identical side effects.
- The disposable integration harness is copied from `Tools/Verification/` into `Assets/ForestPrototype/`, run, then removed together with its generated `.meta`.
- It can touch `forest-save.json`; do not run it where the local save matters unless its backup/restore behaviour is acceptable.
- Auto-start verification scripts must never remain in a playable build.
- Deterministic/lifecycle hashes are comparable only under the same verified Editor/configuration conditions described by the harness documentation.
