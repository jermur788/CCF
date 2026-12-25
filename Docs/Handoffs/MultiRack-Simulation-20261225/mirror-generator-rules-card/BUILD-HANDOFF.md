# Mirror generator: include the agent quick card

Status: built and self-checked; awaiting independent review.

- Base: `028d64eaac8a73f4a04ba30154d1a644a26ac0a6` (`integration/2d-sim`)
- Branch: `docs/mirror-generator-rules-card-20261225`
- Code commit: `3049c4cbc3661005c29057d7b54c136ed4a8d854`

## Change

One line in `Tools/ProjectContext/generate_project_instructions.py`: `Docs/Project/instructions/AGENT-QUICK-CARD.md` joins `CONTEXT_PATHS`, next to the other instruction files. That list drives the source checks, the context commit, the mirrors and the manifest. The card is now required, must be committed before a clean run, and advances the context commit when it changes.

The two composites were left alone. They combine a role file, the AgentWorkflow authority block and the shared instructions, and the shared instructions already point to the card. Copying the card in would duplicate its text.

## Proof

Run with a bundled Python 3.13, standard library only.

| Check | Result |
|---|---|
| Base version, output outside the repo | Exit 0; 12 mirrors, 2 composites, 1 manifest |
| New version, default output | Exit 0; 13 mirrors, 2 composites, 1 manifest |
| Card mirror body against the committed card | Identical |
| Card in manifest `source_files` and `mirror_files` | Present; both hashes recomputed and correct |
| All other manifest hashes | Recomputed and correct |
| Context stamp | Full 40-character SHA, equal to the code commit |
| Files added or removed against the base output | Card mirror added; none removed |
| Other mirrors and both composites | Only stamp and timestamp lines differ, with one expected exception: the script's own mirror also contains the new line |
| Working tree after the run | Clean; generated output then deleted, nothing ignored left behind |

## Follow-ups (not changed here)

1. `integration/unity-3d` has the old script, identical to the base copy, and does not contain the card. If this script reaches that branch without the card, generation there stops with "Missing canonical context source(s)". Bring both together.
2. These instruction files are still not mirrored: `assets-blender.md`, `ecology-teaching.md`, `multi-agent.md`, `unity-3d.md`.
3. The "Instruction sources" line in `Docs/Project/AgentWorkflow.md` (Generator paragraph) names the shared and two role files, but not the card.
4. Mirrors need regenerating from the integrated branch and refreshing in Drive. The Drive folder will need a new file for the card.

## Not verified

Nothing was uploaded to Drive, and existing Drive copies were not inspected. `--preview-dirty` was not run. No simulator, Unity or gate script was run; none is affected by this change.
