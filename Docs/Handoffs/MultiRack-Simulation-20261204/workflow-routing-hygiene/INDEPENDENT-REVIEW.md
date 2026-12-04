# Independent G2 review — Workflow routing hygiene

- Reviewed range: `2981199a6685e3c1994b0da1dc8298581618a7cd..a88f5bae8daebc12a3b9bdf0ae58c3d9fb191d9f`.
- Reviewer: Codex GPT-6.2 Sol, medium effort, in a separate thread from the Claude Sonnet 5.5 writer. The owner packet assigns this cross-family review of the two candidate commits. See criterion 4 for the ambiguity in the candidate's proposed policy.
- Verification: documentation diff, commit metadata, T3 run metadata, and JSONL inspection. Builds and tests skipped per packet.

1. **PASS — Scope.** The diff modifies `Docs/Project/AgentWorkflow.md` and `Docs/Project/instructions/multi-agent.md` and adds only `HANDOFF.md` and `routing-ledger.jsonl` in the allowed handoff directory. The raw commit parents link `a88f5bae` to `bc425bc3` and `bc425bc3` to the pinned base.

2. **PASS — Obsolete labels.** A case-insensitive search of both candidate docs found zero matches for the three obsolete phrases. The base contained the Sonnet default and neither read-only integrator phrase. Calling the integrator a write role accurately describes merging approved work. Criterion 6 covers the scope problem with “only.”

3. **PASS — Effort policy.** Both docs start at medium or high, prohibit xhigh as a default, prefer a stronger model over xhigh on a lighter model, and allow Opus 5.5 or Neon above high only after high fails. Both permit Opus 5.5 for complex engineering and as default primary builder when assigned by the packet. See [AgentWorkflow](../../../Project/AgentWorkflow.md#effort-cap-and-escalation) and [multi-agent](../../../Project/instructions/multi-agent.md#routing-effort-and-provenance).

4. **FAIL — Guardrails.** Both docs specify ordered fallbacks per role, require exhausted write routes to STOP and ask the owner, forbid unlisted models from writing or pushing, and prescribe `SAME-FAMILY — not G2-independent`. The phrase “every author in the candidate's lineage” leaves the start of that lineage undefined. Read as Git ancestry, it disqualifies the packet's assigned reviewer because Codex GPT-6.2 Sol authored `9413595b`, an ancestor of the pinned base. Read as the two commits under review, both authors are Claude. Define the boundary using the pinned baseline and specify that all authors who contributed to the reviewed candidate count, including carried-forward work under review.

5. **FAIL — Provenance.** Both docs specify the record schema, durable ledger, `INTEGRATED` merge SHA and handoff state update, and commit identity rule. The ledger contains eight valid JSON objects with the five top-level record fields, counting the event discriminator. The six records for failed reviewer routes disclose that the timestamps are UTC logging times. Both writer commits identify Claude as author and committer and contain `Executed-By: Claude/Sonnet 5.5/medium`. The checkout inherits a shared Git `user.name` of `DeepSeek V4.1 Flash orchestrator`, but the writer commit identities were preserved.

   The writer records at lines 1–2 both use `UNKNOWN (not exposed to writer)` for the thread ID and `13:37:55Z` for dispatch and return, without a retroactive-logging note. The T3 writer thread exposes its ID, `77adf9d5-bdf8-4b93-8b21-20593882f05b`, and its first run shows a request at `13:34:29Z` and completion at `13:38:32Z`. The shared ledger timestamp matches the docs commit, which occurred during that run. Use the available run metadata or identify each timestamp as a logging time. The ledger and handoff also report executed effort as unknown while both trailers assert medium. The routing configuration confirms requested effort. Reconcile what “Executed-By” can claim when observed effort is unavailable.

6. **FAIL — Consistency.** The additions are concise and do not duplicate root `AGENTS.md` at the candidate. At [Roles](../../../Project/AgentWorkflow.md#roles), “writes integration branch only” conflicts with [Live task locks](../../../Project/AgentWorkflow.md#live-task-locks) when an assigned integrator maintains the authoritative coordination branch and it is separate from the integration branch. Scope the label to integration writes and explicitly preserve separately assigned coordination duties. The [standard task packet](../../../Project/AgentWorkflow.md#standard-task-packet) also lacks a field for the newly mandatory per-role fallback list. Put the requirement in the template so a packet filled out as written captures it.

INTEGRATION DECISION: NEEDS CHANGES

Dashboard synchronization was outside this review packet and remains unverified.
