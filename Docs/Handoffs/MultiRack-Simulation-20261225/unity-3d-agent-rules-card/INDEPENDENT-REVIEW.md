# Independent review of the Unity 3D instruction change

- BASE 8956a3b043400cfa5ecb18e2806bbe7cea204004
- HEAD_R a75ca25770e4f732390b710ae799680c3761258e
- SRC 028d64eaac8a73f4a04ba30154d1a644a26ac0a6

## Blocking

1. **Ownership can be reclaimed without release.** Compare HEAD_R active-tasks.md:5?11 and BUILD-HANDOFF.md:75?83 with decision-log.md:165 (D-091). Search BASE active-tasks.md for #690, especially lines 128, 135 and 1128. The log expressly preserves a conditional sole save writer, requires physical reconciliation and forbids automatic release. #718 was held pending approval. Neither proves a running process. I found no documented release for #690 in that log. The blanket reset can be read as cancelling even non-Unity ownership. Keep the table empty and retire the historical rows, but require checking conflicting custody and documenting release, owner cancellation or handoff before reassignment. Include the claim refresh before edits and Unity acquisition from current-milestone.md:208. Flag #690 in the handoff.

## Non-blocking notes

- **Live branch.** Compare active-tasks.md:9?11 with AgentWorkflow.md:256,297?299. The workflow permits a designated coordination branch and does not mandate main alone. The 3D designation is reasonable under branch separation. Live Git refs confirmed main and BASE share the old log blob. Keep the Manager or assigned integrator as sole writer. Obtain missing lane paths from the current packet or Manager before use.
- **Simulation scope.** Compare AGENTS.md:10,53 and card:27?28 with shared-project-instructions.md:51?53. Inspect SitkaGrowthModel.cs:41?48 under Assets/ForestPrototype and list the card's Core tree at HEAD_R and SRC. Existing Unity calculations are real, Core is SRC-only. The short set safely rules out cross-branch edits but leaves maintenance ambiguous. Clarify in unity-3d.md that the card grants no migration or local maths exception. Resolve an affected task explicitly before editing.
- **Date precision.** BUILD-HANDOFF.md:75 describes entry dates correctly. Search BASE active-tasks.md:35 for 2026-11-26. That later timestamp is a provider limit, not a registration.

## Checks and limits

- Compared BASE AGENTS.md line by line against both destinations. 60 of 83 nonempty lines match exactly. The remainder cover startup triggers, a heading, the routing addition and the historical audit, which imposed no independent rule. All 23 repository bullets, Unity version, Input System, URP, package/LFS approval, separate Library, frozen baseline, single-writer assets, YAML, metadata/GUID, harness cleanup, save warnings and behaviour checks survive.
- Shared diff adds startup and Agent-First. Only routing was rewritten. Card section 4 replaces preferences. AgentWorkflow.md:227?231 retains the named coordination limit, independence and fallback controls. Identity tracking survives. The four standing rules match BASE active-tasks.md:1050?1053. Targeted searches found no confirmed current physical holder.
- Seven allowed files only. Git diff --check passed. LF, no BOM, no personal identifiers or host paths found in additions or messages. Both commits have Executed-By trailers. Card blob b7fa48bf705f9ce6e7933bd68ef93976df17524f matches SRC. SRC Unity text retained. Startup paths resolve locally or are identified as external, generated or 2D.
- LC_ALL=C.UTF-8 wc -m on committed blobs confirmed 271,938 before, 296,689 with research, 17,081 after. Separate logs measured 900,844 and 1,576.
- Git and targeted text inspection only. No machine custody, runtime, pins, generated mirrors or external issue status verified. Verdict only. No merge authority.

INTEGRATION DECISION: NEEDS CHANGES
