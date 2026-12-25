# Agent docs follow-up: build handoff

- **Branch:** `docs/agent-docs-followup-20261225`
- **Base:** `05602fbfe7f5141a7580b6dc13e151ab70f6eab8` (`integration/2d-sim`)
- **State:** built and self-checked. Awaiting independent review. Not merged.

## What changed

- `Docs/Project/instructions/unity-3d.md`: the "read these seven documents first" list is now a table of the same seven documents, each with a trigger. The live task lookup at the start of substantial work stays. Every rule below the list is unchanged.
- `Docs/Project/instructions/AGENT-QUICK-CARD.md`: the model routing now cites the committed roadmap v1.84, not the uncommitted v1.83.
- Roadmap v1.84, corrections only:
  - The rules card is marked as combined, with its merge commit, and the 2D tip is updated.
  - The finished combine leaves the priority queue. The Windows package is now first, and the leftover docs work moves under "Reliability & Tooling Quick Wins".
  - One line says where the `R-` and `F-` labels are explained.
  - The Windows laptop note says an inactive `JitDriver.sys` file remains.

## Known limits

- The 3D branch at `8956a3b0` has no `unity-3d.md`, and its older `AGENTS.md` still lists the seven documents to read first. Agents starting from that branch get no saving until the instruction files are brought over. The roadmap already lists that as parked.
- Not done here: shortening the 3D `active-tasks.md`, and adding the card to the Drive mirror generator.
- Docs only. No build, test, browser, Unity or server was run.
