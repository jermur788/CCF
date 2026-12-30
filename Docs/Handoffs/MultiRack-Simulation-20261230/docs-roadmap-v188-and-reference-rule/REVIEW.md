# Review: roadmap v1.88 and the Reference-First Art Rule

- **Commit reviewed:** `8dcd77c5bc316540b1ddd03d52b5a87895cbe43b` (includes `95ea0e119a23ceb75873c8216a9a34896a211e9b`)
- **Base:** `7446a43507aff0820c761228146411d20165320a`
- **Type:** documents only, fresh independent read-only review

## Result

No blocking findings. Every required item (1a to 1e, and the rule in all four places) is present and matches the packet. No earlier roadmap item was lost.

## Notes (not blocking)

- **N1, already there before this change.** Section 2 is now dated 2026-12-30, but still says first-person hand wiring is "held pending owner visual sign-off", and queue item 3 still asks for it. The hands were combined on the 3D branch in `334cfe6a6`. Reproduce: `git merge-base --is-ancestor 334cfe6a6 acaa375c`, then `git show -s 334cfe6a6`. Correct both lines at the next roadmap update.
- **N2, reach of the rule.** The rule is in `AGENTS.md` and the quick card on the 2D line only. The 3D branch needs its own copy, because Unity art work starts there. This was outside the task's file fence.
- **N3, not provable from git.** The audit figures, owner approval of the planting art pack, the accepted elbow pinch and the running Fedora pass match the packet. I found no record of the audit figures or the elbow decision in the documents on the branches searched, so they rest on the packet.

## State claims checked with git

| Claim | Result |
|---|---|
| 2D tip `7446a435`, 3D tip `acaa375c`, `main` `bdeb6a32` | Match the remote branches |
| Scenario 2 Stage 4 combined at `837a6786`, review `986eb585` approved | True. The review covers `4e57087b`, the merged feature commit |
| Scenario 3 engine combined at `a8090b1e`, nothing calls it, placeholder values | True. No source outside its own folder refers to it; the merge message says the same |
| Uneven ground and sloped walk in `acaa375c` | True |
| Two older failing Node tests updated in `5a7baffa` | True, both files changed there. The tests were not run |
| Work Plan, tutorial, opening pictures, grass, Scots pine, Sitka, Space key, satellite backdrop | True, from the merges between `7da86c9d` and `7446a435` |
| Alder fix `04b4a75a` still open | True, on neither shared branch |
| Blank CSV provenance becomes `Observed`; `z_m` is horizontal; 3,000-tree cap | True in `IntegrateMarteloscopeReader.cs`, `GenericTreeListCsvReader.cs` and `CustomWoodlandStandGenerator.cs` |

## Other checks

- `git diff --check`: clean.
- File fence: only the roadmap, `AGENTS.md` and the quick card changed. `AgentWorkflow.md`, code and assets are untouched.
- Skills: compared with their backups, each `SKILL.md` gained exactly one line, the same rule text as the two repository files.
- Added lines and commit messages: no personal names, account handles or absolute host paths. Corridors are "racks" and the 2D view is "Stand Map".
- Both commits have an `Executed-By` trailer.
- Removed lines read one by one: each was updated or its content is kept elsewhere in the file.
- Not run: builds, unit tests and browser tests, as this is a documents-only change.

INTEGRATION DECISION: APPROVED
