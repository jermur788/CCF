# Handoff — Agent Instructions Slim (docs only)

Branch: `docs/multi-2d-agent-instructions-slim-20261204-v1` (base `d3e8ec8602fc0428ffbe481739a09cec23a20377` = origin/integration/2d-sim)

## Objective

Cut automatic per-session context: archive the stale coordination log and slim root `AGENTS.md` to <= 2,500 bytes with an on-demand reference table, keeping every non-negotiable rule.

## Sizes

| File | Before | After |
|---|---|---|
| `AGENTS.md` | 9,157 | 1,620 |
| `Docs/Project/coordination/active-tasks.md` | 448,368 | 791 |

## Changes

- Archived the old log byte-identically to `Docs/Project/coordination/archive/active-tasks-2026-11.md`; replaced the live file with a compact header.
- New on-demand files: `Docs/Project/instructions/{unity-3d,assets-blender,ecology-teaching,multi-agent}.md`. Moved text is verbatim apart from headings and the "Read when:" lines. The old AGENTS.md "Before substantial work, read" list went into `unity-3d.md` so no content is lost.
- Deleted "Legacy instruction migration audit" (remains in git history).

## Verification (commands and output)

```
$ wc -c AGENTS.md Docs/Project/coordination/active-tasks.md
1620 AGENTS.md
 791 Docs/Project/coordination/active-tasks.md

$ sha256sum Docs/Project/coordination/archive/active-tasks-2026-11.md
a45b722413c2d27c2bf99c021cafcadc5d7ad80dc7e18ebda6c1e1fb2627b987
$ git show d3e8ec86:Docs/Project/coordination/active-tasks.md | sha256sum
a45b722413c2d27c2bf99c021cafcadc5d7ad80dc7e18ebda6c1e1fb2627b987   (match)

test -f for every path in the AGENTS.md table: all OK
git diff --name-only <base>...HEAD | grep forbidden paths: none touched
git status --short: empty after commit
```

## Commits

- Content commit: `81cd0249019546db8ef5a594942b258b0700cfbb`
- Handoff commit: see `git log` on the branch (this file is added in a follow-up commit).

## Residual risks

- Agents that relied on the removed reading list now get it only via `unity-3d.md`; `Tools/ProjectContext/generate_project_instructions.py` was not touched and may still reference old AGENTS.md text.
- `current-milestone.md`, `game-brief.md` and `research-index.md` are no longer named in AGENTS.md; they remain listed only in the preserved reading list inside `unity-3d.md`, so 2D-only sessions will not see them unless the task packet names them.
- No builds or tests were run (docs-only).

## Merge status

Nothing was merged. The branch was pushed only; origin/main and origin/integration/2d-sim are untouched.

## Repair after independent review

Review verdict was NEEDS CHANGES (F1-F4); AGENTS.md repaired only for those.

- F1: opening line kept verbatim, now qualified: packet picks scope inside user > decision log > current milestone > game brief and cannot waive owner approval, frozen baselines, asset preservation or the fences.
- F2: table now has "Every task start" (AgentWorkflow, current-milestone) and "When relevant" (decision-log, game-brief, research-index, targeted sections only); closing note skips only the two Unity-only rows.
- F3: added compact "## Working rules" section for all sessions.
- F4: generated `.sln`/`.csproj` rule now says "without a specific reason"; Library/Temp/Logs/obj/bin stay generated folders.
- AGENTS.md size: 2488 bytes (limit 2,500).
- Repair commit SHA: see `git log` on the branch (the SHA cannot be embedded in its own commit; reported in the repair return message).
- Second bounded repair closed the residual F3 applicability gap: universal `.vscode/settings.json` fence, widened trade-off duty, and an owner-explanation route in the Read-on-demand table; AGENTS.md now 2499 bytes (limit 2,500).
