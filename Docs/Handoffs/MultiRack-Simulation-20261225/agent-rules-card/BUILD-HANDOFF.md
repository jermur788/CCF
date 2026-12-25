# Agent quick card: build handoff

- **Branch:** `docs/agent-rules-card-20261225`, in a separate worktree of its own
- **Base:** `7dfd1cb8a09c736432d94473a9557249ea02a5af` (`integration/2d-sim`)
- **Docs commit:** `dfcd3146f`. This handoff and the ledger are in the commit after it.
- **State:** built and self-checked. Not independently reviewed, pushed or merged.

## What changed and why

Agents were told to read two long documents at every task start. They now read the task packet, then one short card.

- `Docs/Project/instructions/AGENT-QUICK-CARD.md` (new): paths, pins, guardrails, anti-waste rules, current model routing, and when to open the canonical docs.
- `AGENTS.md`: names the card as the only general startup read. `AgentWorkflow.md` and `current-milestone.md` are now on-demand rows with triggers. Every "Never break these" item, working rule and other on-demand row is unchanged. The closing line gains "on their triggers".
- `Docs/Project/instructions/shared-project-instructions.md`: a short Startup section pointing to the card. All existing text is unchanged.

## Startup reading, in characters (from committed blobs)

| | Files | Characters |
|---|---|---|
| Before | `AGENTS.md` 3,123 + `AgentWorkflow.md` 28,316 + `current-milestone.md` 25,453 | 56,892 |
| After | `AGENTS.md` 3,510 + card 4,327 | 7,837 |

That is 49,055 fewer characters, about 86% less. Task packets and any on-demand reading are extra in both cases.

## Packet assumptions that were out of date

- `AGENTS.md` was already slim, already had the full Agent-First rule, and had no ZX20 wording. The shared instructions already had Agent-First too. Nothing was duplicated or shortened.
- The committed roadmap is v1.82; v1.83 was not found in any fetched ref (coordinator's check). v1.82 names a different model trio, and `AgentWorkflow.md` prefers Sonnet 5.5 and reserves Opus. The card labels its routing as the owner's 2026-12-25 instruction and says what it replaces.
- `global.json` pins `8.0.133` with `latestPatch`, so newer `8.0.1xx` patches also work. The card says so.
- The Fedora desktop also has Unity installed. The card says so and sends heavy GPU work to the laptop.

## Checks

Run in Git Bash against the committed blobs of `dfcd3146f`. `BASE` is `7dfd1cb8` and `CARD` is the card's path.

| Check | Command | Result |
|---|---|---|
| Card is at most 6,000 characters | `git show HEAD:$CARD \| wc -m` (and `wc -c`) | PASS: 4,327 characters, 4,327 bytes |
| No CR bytes or BOM | `git show HEAD:<file> \| tr -dc '\r' \| wc -c`; first three bytes with `od` | PASS: none in the 3 changed files |
| Whitespace | `git diff --check $BASE HEAD` | PASS: clean |
| Only fenced paths | `git diff --stat $BASE HEAD` | PASS: 3 files |
| Privacy | `grep` of added lines and commit messages for host paths, email addresses and names | PASS: only the noreply trailer |
| No safety rule removed | `git diff $BASE HEAD -- AGENTS.md` | PASS: 2 lines replaced (the startup row and the closing line) |
| Card paths exist | `git cat-file -e HEAD:<path>` | PASS: all 10 checked paths exist. The frozen DLL is git-ignored. |
| Clean tree | `git status --short` | PASS: empty |

The handoff commit adds only this file and the ledger. The same checks are rerun at branch head and reported to the coordinator.

## Not verified

- `CCF_ANGLE=gl` matches existing browser test scripts. The `180s` timeout, the protected ports, the machine roles and `~/CCF-Asset-Workshop/` are owner-supplied.
- The DLL hash matches the pin in `src/Core/SitkaP1.Core.csproj`. The DLL itself was not hashed.
- No build, test, Unity, browser or gate script was run. This is a docs-only change.

## Known limits

- `unity-3d.md` still lists `AgentWorkflow.md`, `current-milestone.md` and others to read before substantial Unity work, so Unity tasks do not get the full saving. It was outside the file fence.
- `AgentWorkflow.md` still requires a live lock lookup at substantial task start. The card keeps that as a targeted lookup.
- `AgentWorkflow.md` still carries the older model preference. The card overrides it only by citing the owner's instruction.
- `Tools/ProjectContext/generate_project_instructions.py` does not list the card, so Drive mirrors will mention it without including it. Changing `AGENTS.md` and the shared instructions also moves the context commit, so mirrors need regenerating after integration.
- The card's routing, `main` SHA and ports will date. Update them when the owner changes them.
- This changes canonical instructions, so review gate G4 in `AgentWorkflow.md` applies before integration.
