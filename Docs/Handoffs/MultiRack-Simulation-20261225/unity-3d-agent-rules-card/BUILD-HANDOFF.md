# 3D branch agent rules and quick card: build handoff

- **Branch:** `docs/unity-3d-agent-rules-card-20261225`
- **BASE:** `8956a3b043400cfa5ecb18e2806bbe7cea204004` (`integration/unity-3d`)
- **SRC:** `028d64eaac8a73f4a04ba30154d1a644a26ac0a6` (`integration/2d-sim`)
- **Rules commit:** `4816c2dbfac5d95faea0e62034fb453edab7640b`. Original build; see Repair 1.
- **State:** Repair 1 built and self-checked; awaiting a narrow re-review. Not pushed or merged.

## Repair 1

Independent review of `a75ca25770e4f732390b710ae799680c3761258e` returned NEEDS CHANGES. The repair commit is `debabf11ff4bae8d186359c509cb906e7005a1e5`; this handoff and the ledger are in the commit after it.

- **Blocker.** `active-tasks.md` said no November locks carry over and that the old log gives no one ownership. That could be read as cancelling ownership, against D-091. It now retires the rows without releasing anyone, requires a documented release, cancellation or handoff before reassignment, requires a claim refresh before edits and before taking Unity, and names #690, #891, #886 and #887.
- **Same class.** The packet line now says a packet does not by itself end someone's ownership. The empty-table line now covers files as well as Unity. This handoff no longer says that no locks carry over or that nothing looks live. The other changed files had no such wording.
- **Single writer and paths.** `active-tasks.md` now says only the Overall Manager or assigned integrator writes it, and that missing worktree or lane paths come from the packet or Manager.
- **Simulation code.** `unity-3d.md` now says the card's folder rule describes the shared engine on `integration/2d-sim`. Code under `Assets/` stays put, and the card authorises neither migration nor new local simulation maths.
- **This handoff.** Corrected the date wording, the entry statuses, the counts and the affected checks.

## What changed, and why it differs from the 2D copy

| File | Change |
|---|---|
| `Docs/Project/instructions/AGENT-QUICK-CARD.md` (new) | Byte-for-byte copy of SRC. |
| `AGENTS.md` | SRC's slim structure. Adds a bold instruction to read `unity-3d.md` for every Unity task, and a note that the card's 2D paths live on `integration/2d-sim`. Keeps the ecology, Blender/assets and multi-agent rules in full, because the three files that hold them on the 2D branch do not exist here. The table lists only files on this branch. |
| `Docs/Project/instructions/unity-3d.md` (new) | SRC version, every line kept, plus a short branch rule and a note on simulation code. BASE had no Unity rule or stricter wording that SRC lacked. |
| `Docs/Project/instructions/shared-project-instructions.md` | BASE text kept. Adds Startup (with one sentence on `unity-3d.md`) and the full Agent-First Execution rule. Only the model-routing paragraph is reworded (below). |
| `Docs/Project/coordination/active-tasks.md` | SRC's short version. Points to the full old log in Git history instead of an archive file that does not exist here. Retires the November rows as a live list without releasing any ownership. Keeps four standing rules from the old log, three of which were not found in the four main canonical documents. |

## Where each BASE `AGENTS.md` section lives now

| BASE section | Now |
|---|---|
| Startup list of seven documents | Replaced on purpose by on-demand rows in `AGENTS.md` and `unity-3d.md`; all seven documents are still listed |
| AgentWorkflow ownership sentence | `AGENTS.md` and `unity-3d.md`, unchanged |
| Repository and Unity rules (all 23 bullets) | `unity-3d.md`, unchanged; the main ones also in short form in `AGENTS.md` |
| Ecology and communication | `AGENTS.md`, unchanged |
| Verification | `unity-3d.md`, unchanged |
| Serialized Unity assets | `unity-3d.md`, unchanged |
| Blender, binaries and asset production | `AGENTS.md`, bullets unchanged; heading raised one level |
| Verification harness warnings | `unity-3d.md`, unchanged |
| Multi-agent | `AGENTS.md`, unchanged except one added sentence pointing to section 4 of the card for current named models |
| Legacy instruction migration audit | Dropped. It is a history table that only says where rules live; the rule sections it points to are all kept. It remains in Git history at BASE. |

## Model routing paragraph, before and after

Before:

> **Model routing.** Read the user's, Development Profile's, packet's and task's routing restrictions before assigning work, and select each route explicitly; an inherited or host-default model is never permission. Defaults beneath those restrictions: coordination, planning, routing, monitoring and read-only evidence inspection by DeepSeek V4.1 Flash or the Manager chat; routine implementation by Sonnet 5.5; complex engineering, architecture, Unity and specialist assets by Opus 5.5; substantive independent review by GPT-6.1 Sol, or a suitably independent Opus 5.5 route where Sol is unavailable or unsuitable. DeepSeek V4.1 Flash is coordination-only: it never writes or changes code, tests, assets, implementation documentation or fixes and never gives a substantive independent review, even for a trivial change. Verify actual availability and capability; use an alternative only with a recorded justification that it is permitted and capable; otherwise the affected task is BLOCKED, never run by the coordinator. Record requested, selected, resolved and executed identity where observable, keeping UNKNOWN and any mismatch. AgentWorkflow's Cost-aware task routing owns the full policy.

After:

> **Model routing.** Read the user's, Development Profile's, packet's and task's routing restrictions before assigning work, and select each route explicitly; an inherited or host-default model is never permission. The current named-model defaults beneath those restrictions are in section 4 of `Docs/Project/instructions/AGENT-QUICK-CARD.md`. Substantive independent review needs a suitably independent route. A coordination-only route never writes or changes code, tests, assets, implementation documentation or fixes and never gives a substantive independent review, even for a trivial change. Verify actual availability and capability; use an alternative only with a recorded justification that it is permitted and capable; otherwise the affected task is BLOCKED, never run by the coordinator. Record requested, selected, resolved and executed identity where observable, keeping UNKNOWN and any mismatch. AgentWorkflow's Cost-aware task routing owns the full policy, apart from the named-model preferences the card replaces.

The coordination-only limit is kept as a general rule. `AgentWorkflow.md` still applies it to DeepSeek V4.1 Flash by name.

## Startup reading, in characters

Counted with `LC_ALL=C.UTF-8 wc -m` on committed blobs.

| Before (BASE) | Characters |
|---|---|
| `AGENTS.md` | 9,352 |
| `AgentWorkflow.md` | 30,962 |
| `decision-log.md` | 118,560 |
| `current-milestone.md` | 31,716 |
| `game-brief.md` | 11,414 |
| `unity-project-overview.md` | 69,934 |
| **Total without `research-index.md`** | **271,938** |
| `research-index.md` (conditional) | 24,751 |
| **Total with `research-index.md`** | **296,689** |
| `active-tasks.md`, separately | 900,844 |

| After | Characters |
|---|---|
| `AGENTS.md` | 7,449 |
| `AGENT-QUICK-CARD.md` | 4,312 |
| `unity-3d.md` | 5,744 |
| **Total** | **17,505** |
| `active-tasks.md`, separately | 3,519 |

That is about 94% less than the 271,938 total. Task packets and on-demand reading are extra.

## Old task log: ownership check

The latest registration in the log is dated 2026-11-24, and the top entries are all 2D simulator work. One later timestamp exists: 2026-11-26, the end of a provider usage limit, not a registration. An old date does not end ownership (D-091).

**For the owner: #690 needs a decision.** The log and the issue name one session as the conditional sole writer of 17 shared-save paths. I found no release of that assignment in either. The issue was still open on 2026-12-25, titled as approved to start but not yet running. Its earlier cutoff date does not release it. Until the owner or Manager records a release, cancellation or handoff, nobody else should take those paths.

Unity/3D entries checked in the log and on GitHub on 2026-12-25:

| Entry | GitHub | Finding |
|---|---|---|
| **#690**, shared save integration | Open | No release found. Named in `active-tasks.md`. |
| **#891**, ground-material pilot | Open | Work was done after the log entry. Author reported the Unity lock released; no release found for the worktree or its unpushed branch. Named. |
| **#886**, tree collision fix | Open | A repaired candidate exists and the owner partly tested it, although the title still says ready. No release found. Named. |
| **#887**, 3D asset manager role | Open | Still marked running; GitHub-only, no Unity lock. No release found. Named. |
| **#718**, Compact30 scene | Open | Later comments document release of the lane's Unity custody after #809 and #813. New work needs a fresh claim. Not named. |
| **#894**, tree-trunk pilot | Open | Ready, never claimed in the log or issue. Not named. |
| **#884**, former 3D manager role | Closed | Reassigned to #887, with delivery coverage to #425. |
| **#460**, one-rack native study | Closed | Handed off 2026-11-13. |
| **#461**, paired-treatment research | Closed | Handed off and manager-approved 2026-11-13. |

This was a text search of a very large log and its linked issues, not a full audit. Other entries may have the same problem. No machine's worktrees or real Unity lock state were checked.

## Checks

Rerun for Repair 1. The coordinator gets a final rerun at branch head.

| Check | Result |
|---|---|
| Card blob equals SRC | PASS: both `b7fa48bf705f9ce6e7933bd68ef93976df17524f` |
| Every non-empty BASE `AGENTS.md` line found exactly in `AGENTS.md` or `unity-3d.md` | 60 of 83 found. The other 23 are the 8 startup lines, the Blender heading level, the Multi-agent paragraph with one added sentence, and 13 legacy-audit lines. No rule bullet is missing. |
| Every BASE shared-instructions line kept | PASS, except the model-routing paragraph quoted above |
| Every SRC `unity-3d.md` line kept | PASS |
| Only fenced paths; `git diff --check` | PASS; clean |
| No CR, no BOM | PASS for all changed files |
| Privacy scan of added lines and commit messages | PASS: only the noreply trailer |
| Named repository paths exist | PASS. The only exceptions are the 2D paths, labelled as on `integration/2d-sim`. |

## Not verified

No Unity, build, test, browser, gate or generator script was run. The card's machine roles, ports and pins were not checked again.

## Follow-ups, all outside the file fence

1. `Docs/Project/AgentWorkflow.md` still has the old named-model table. The card overrides only the model preference.
2. `AgentWorkflow.md` calls the live task file the copy on the "authoritative coordination/main branch". `main` still holds the old 900,844-character log. The new file tells 3D agents to use the copy on `origin/integration/unity-3d`. The reviewer should confirm that reading.
3. `AgentWorkflow.md` also says to use worktree paths recorded in `active-tasks.md`. Those records are now only in Git history, so `active-tasks.md` sends agents to the packet or Manager.
4. `current-milestone.md` tells workers to refresh `active-tasks.md` before substantial edits and before taking the Unity lock. This does not conflict; it is now a short read.
5. `unity-3d.md` now leaves existing 3D simulation code in place. Whether to migrate it, or allow new local maths, still needs an explicit owner or Manager decision when a task requires it.
6. `Tools/ProjectContext/generate_project_instructions.py` does not list the card or `unity-3d.md`, so Drive mirrors will name them without including them. Mirrors need regenerating after integration.
