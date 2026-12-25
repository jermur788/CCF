# Independent review of the agent quick card

Reviewed 5b9fac4d8c58748bd22a43eb9b0f2e1b31b1264f against 7dfd1cb8a09c736432d94473a9557249ea02a5af. Commands below use HEAD at the reviewed commit and $base at the stated base. This G4 review grants no merge authority.

## Checks

- `git rev-parse HEAD`, `git ls-remote origin refs/heads/integration/2d-sim` and the corresponding main lookup confirmed the candidate, base and protected bdeb6a32. Checked the live-tip active-tasks guidance.
- `git diff --name-status $base HEAD` showed only the three instruction files, build handoff and ledger. `git diff --check $base HEAD` passed. Inspected additions and `git log -2 --format="%H %P %B" --stat HEAD`. Both commits end in Executed-By. No personal identifiers or machine-specific paths found. The workshop shorthand is portable.
- `git show HEAD:<path> | wc -m` and `wc -c` gave 4,327 for the card, below 6,000. For all five blobs, `tr -dc '\r' | wc -c` gave zero and `od -An -tx1 -N3` showed no BOM.
- `git diff $base HEAD -- AGENTS.md Docs/Project/instructions/shared-project-instructions.md` preserved every safety and working rule. The new triggers cover context, worktrees, locks, gates and unresolved scope. Card lines 56-63 retain the substantial-task live lookup. AgentWorkflow lines 255-259 still govern pre-write checks. No unsafe direction found.
- Compared card lines 9-63 with the packet, decision log (D-020, D-035, D-063, D-071), AgentWorkflow authority, verification, routing and locks, and roadmap lines 1-30. Required pins, machine roles, separation, vocabulary, privacy, execution, effort and testing rules are present. No active ZX20 direction. Line 45 explicitly attributes the routing override to the owner and distinguishes it from committed v1.82 and older workflow preferences.
- `git cat-file -e HEAD:<path>` passed for tracked references. Checked global.json, SitkaP1.Core.csproj lines 7-8, `git check-ignore -v` for the DLL, launcher /multi references and the browser runner's CCF_ANGLE default. Confirmed the Unity reading list and mirror generator omission.

## Blocking findings

None.

## Non-blocking note

N1. BUILD-HANDOFF.md lines 16-23 label byte totals as characters. In Git Bash with LC_ALL=C.UTF-8, compare `git show "$base:Docs/Project/AgentWorkflow.md" | wc -m` with `wc -c` and repeat for current-milestone.md. Counts are 28,288 and 25,349 characters versus 28,316 and 25,453 bytes. Including AGENTS.md gives 56,760 characters before and 7,837 after, saving 48,923. Relabel the table in bytes or correct the counts. The 86% estimate and card limit remain valid.

## Limits

Git and text only. No runtime, hardware, external workshop, DLL contents, port or timeout checks. Routing comes from the supplied owner instruction. Did not independently search every ref for v1.83, regenerate mirrors or verify historical worktree state.

INTEGRATION DECISION: APPROVED
