# 3D branch agent rules and quick card: build handoff

- **Branch:** `docs/unity-3d-agent-rules-card-20261225`
- **BASE:** `8956a3b043400cfa5ecb18e2806bbe7cea204004` (`integration/unity-3d`)
- **SRC:** `028d64eaac8a73f4a04ba30154d1a644a26ac0a6` (`integration/2d-sim`)
- **Rules commit:** `4816c2dbfac5d95faea0e62034fb453edab7640b`. This handoff and the ledger are in the commit after it.
- **State:** built and self-checked. Not independently reviewed, pushed or merged.

## What changed, and why it differs from the 2D copy

| File | Change |
|---|---|
| `Docs/Project/instructions/AGENT-QUICK-CARD.md` (new) | Byte-for-byte copy of SRC. |
| `AGENTS.md` | SRC's slim structure. Adds a bold instruction to read `unity-3d.md` for every Unity task, and a note that the card's 2D paths live on `integration/2d-sim`. Keeps the ecology, Blender/assets and multi-agent rules in full, because the three files that hold them on the 2D branch do not exist here. The table lists only files on this branch. |
| `Docs/Project/instructions/unity-3d.md` (new) | SRC version, every line kept, plus a short branch rule. BASE had no Unity rule or stricter wording that SRC lacked. |
| `Docs/Project/instructions/shared-project-instructions.md` | BASE text kept. Adds Startup (with one sentence on `unity-3d.md`) and the full Agent-First Execution rule. Only the model-routing paragraph is reworded (below). |
| `Docs/Project/coordination/active-tasks.md` | SRC's short version. Points to the full old log in Git history instead of an archive file that does not exist here. Says no November locks carry over. Keeps four standing rules from the old log, three of which were not found in the four main canonical documents. |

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
| `unity-3d.md` | 5,320 |
| **Total** | **17,081** |
| `active-tasks.md`, separately | 1,576 |

That is about 94% less than the 271,938 total. Task packets and on-demand reading are extra.

## Old task log: lock check

The top entries (2026-11-24) are all 2D simulator work. I also searched the log for Unity/3D rows that claim to be active. None looks live today, and nothing in the log is later than 2026-11-24. These entries were still formally open, so the coordinator should know about them:

- **#460**, compact one-rack native study: owner-authorised, "awaiting physical lock/preflight; not running Unity".
- **#886**, Compact30 tree collision fix: packet ready, worker not started, no lock claimed.
- **#891** and **#894**, ground-material and tree-trunk pilots: packets ready, not running in the log.
- **#884** and **#887**, 3D manager roles: registered as running, GitHub only, with no Unity lock. #887 says #884 was reassigned.
- **#461**, paired-treatment research: "prospective, running after this entry", explicitly non-Unity.

This was a text search of a very large log, not a full read. No machine's real Unity lock state was checked.

## Checks

Run on the rules commit; the coordinator gets a rerun at branch head.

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
3. `AgentWorkflow.md` also says to use worktree paths recorded in `active-tasks.md`. Those records are now only in Git history.
4. `current-milestone.md` tells workers to refresh `active-tasks.md` before substantial edits and before taking the Unity lock. This does not conflict; it is now a short read.
5. The card says simulation maths lives in a 2D-branch folder that does not exist here. Whether existing 3D simulation code is an accepted exception needs an owner or coordinator answer.
6. `Tools/ProjectContext/generate_project_instructions.py` does not list the card or `unity-3d.md`, so Drive mirrors will name them without including them. Mirrors need regenerating after integration.
