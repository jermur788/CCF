# Multi-Agent Dispatch and Handoffs

Read when: you are dispatching, coordinating, reviewing or handing off work between agents.

## Multi-agent

No model family permanently owns code, Unity, Blender, assets or testing. Follow the current task packet, context commit and temporary ownership from `Docs/Project/coordination/active-tasks.md` (or the lock state copied into the task packet).

When live GitHub access is available, fetch the current authoritative GitHub copy of `Docs/Project/coordination/active-tasks.md` at substantial task start and before reporting that a task/lock is missing. Do not let a stale or dirty local coordination copy override newer live GitHub state.

The Overall Manager may perform GitHub-native coordination, canonical documentation/specification updates and other bounded inspection-verifiable repository changes directly through connected GitHub tools. Such GitHub edits do not imply local worktree, Unity import, compilation, runtime or rendered verification.

Every substantive implementation, qualification, review, integration or research handoff must have a GitHub-tracked Markdown copy. Large raw evidence may remain in external verification storage, but a local-only handoff is administratively incomplete.

### Routing, effort and provenance

Full rules: `Docs/Project/AgentWorkflow.md` (Cost-aware task routing, Roles).

- **Effort cap:** start at `medium` or `high`, never `xhigh` by default. Escalate to a stronger model rather than pushing a lighter model to `xhigh`. Opus 5.5 and Neon never start above `high`; step above `high` only if `high` fails. Opus 5.5 is permitted for complex engineering and as default primary builder where the packet assigns it.
- **Integrator role label:** `integrator (writes integration branch only)` — no feature code or feature specs on task branches; authorised merge and coordination records are still permitted.
- **Ordered fallbacks:** every packet declares an ordered fallback list per role, using the `ORDERED MODEL FALLBACKS (per role):` section of the standard task packet (Primary, Backup in order, then the stop-and-ask rule below).
- **Stop on off-list write fallback:** if all listed routes fail for a write role (builder or integrator), STOP and ask the owner; never self-select an unlisted model to write or push.
- **Full-lineage family separation:** an independent G2 reviewer must differ in model family from every author in the candidate's lineage (authors of commits between the task's pinned base and the candidate HEAD; pre-base history does not count); otherwise label the review `SAME-FAMILY — not G2-independent`.
- **Ledger fields:** every `DISPATCHED` and `RETURNED` record has `requested{provider,model,effort}`, `executed{provider,model,effort}` (or `UNKNOWN` + reason), `thread_id`, and UTC `at` from the system clock.
- **Hand-back and close-out:** commit the final `routing-ledger.jsonl` (or one-line-per-decision summary) under the task's `Docs/Handoffs/…/` folder. Whoever integrates appends one `INTEGRATED` record with the merge SHA and updates the `State` line in `HANDOFF.md`.
- **Commit identity:** coordinators never set a lane-wide Git `user.name` that masks worker commits; every worker commit carries an `Executed-By: <provider/model/effort>` trailer recording the observed execution identity, or the requested identity with an honest note if execution telemetry is unobservable.

Do not call task-branch work integrated or verified until required integration gates have passed. Permanent Google Drive context mirrors are read-only collaboration copies. Make project-context changes in Git and regenerate mirrors; do not edit permanent mirrors as the source of truth.
