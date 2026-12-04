# Workflow Routing Hygiene — Docs-Only Handoff

State: FIX ROUND 2 RETURNED — awaiting delta re-review R2 (R1 decision: NEEDS CHANGES; not integrated)

- Base: origin/integration/2d-sim @ 2981199a6685e3c1994b0da1dc8298581618a7cd
- Docs branch: docs/multi-2d-workflow-routing-hygiene-20261204-v1
- Review branch: review/multi-2d-workflow-routing-hygiene-20261204-v1
- Writer: Claude Sonnet 5.5 (requested effort medium; executed effort not exposed to the writer)

## Changes
- `Docs/Project/AgentWorkflow.md`: replaced "Sonnet 5.5 xhigh" default with the effort cap; Opus 5.5 wording aligned; added Effort cap and escalation, Routing guardrails, Provenance/ledger/close-out sections; Integrator role relabelled `integrator (writes integration branch only)`.
- `Docs/Project/instructions/multi-agent.md`: added concise "Routing, effort and provenance" summary pointing to AgentWorkflow.

## Notes
- No "read-only integrator" / "read-only single integrator" label existed in either edited file at the pinned base; the Integrator role entry was relabelled to the honest wording instead.
- No builds/tests run (docs-only, per packet). Writer's UNC edit tool hit fsync errors; the AgentWorkflow insertion was applied via a WSL Python patcher.

## Fix round 2
- R1 independent review (Codex GPT-6.2 Sol, commit 96abdc2a on the review branch): NEEDS CHANGES.
- Fixes: candidate-lineage boundary defined; integrator label scoped; ORDERED MODEL FALLBACKS added to the task packet template; Executed-By trailer rule clarified; writer ledger records corrected with real thread ID and run times.
