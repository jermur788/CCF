# COORDINATOR HANDOFF — Scenario 1 Tutorial 288 → 252 Reconciliation

Task: `T-SCEN1-TUT252-20261204`
Builder decision: `dec-scen1-tut252-builder-1` / `att-scen1-tut252-builder-1`
Review decision: `dec-scen1-tut252-review-1` / `att-scen1-tut252-review-2`
Base: `610d9296f3b1d4fa39750d4bd8776a3fe650557d` (`origin/integration/2d-sim`)
Candidate: `feat/multi-2d-scen1-tutorial-252-reconcile-v1` @ `481d54382615fdc2a275df060b28e5d0d24ae6fd`
Review: `review/multi-2d-scen1-tutorial-252-reconcile-v1` @ `78b2a9cedb6cd390ad0968175bc9453e2fe42333`
Final docs commit: follows this handoff on the review branch; the reviewed decision HEAD remains `78b2a9ce`.

## Outcome

The scoped presentation and test-assertion reconciliation is **complete and independently approved**:
the tutorial intro and the tutorial drivers now use the integrated Year-0 clearance result of
**252 living stems (126 + 126)** instead of the pre-clearance 288/144.

The required **zero-failure tutorial-flow gate is OPEN**, not passed. `drive-tutorial-flow.mjs`
reports **40 passed / 6 failed** on the candidate; the unmodified base reports **36 passed / 10
failed** with the same six timeouts plus four old 288 assertions that this change fixes. The owner
explicitly accepted publication with that failure documented. The reviewer approved the count
reconciliation on that basis and required the flow gate to remain open until passing flow evidence
exists.

**No merge was performed.** `origin/main` was not touched. No force-push was used.

## Authorization envelope

The user supplied a one-shot orchestrator packet on 2026-12-04 and then chose
**"Commit, document, review"** after the pre-existing flow failure was evidenced. The envelope was:
edit only the listed tutorial copy, tutorial test assertions and handoff docs; update 288→252 and
144→126; run the listed build/module-graph/tutorial-flow checks; publish the named feature and
review branches; run an independent cross-family review; stop before merging. No Core, view25d,
Assets, Packages, ProjectSettings, Docs/Project, frozen-anchor or `origin/main` write.

## Candidate diff

Exactly three code files plus the builder handoff:

1. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js`
   - intro: "two racks and about 288 trees" → "two racks and 252 trees".
2. `Tools/MultiRackSitkaP1Lab/tests/tutorial-flow-fix/drive-tutorial-flow.mjs`
   - starter assertion `livingCount === 288` → `252`.
3. `Tools/MultiRackSitkaP1Lab/tests/tutorial-part1-ui/drive-tutorial-part1.mjs`
   - starter/R18 assertions and labels `288` → `252`, `144` → `126`.
4. `Docs/Handoffs/MultiRack-Simulation-20261204/scen1-tutorial-252/BUILDER-HANDOFF.md`
   - builder record of results and the open flow gate.

No other tracked path is in `610d9296..481d5438`. The legacy 288 figures in
`tests/Core.Tests/Year0RackClearanceTests.cs` are correct historical behaviour and were not edited.

## Verification matrix

| Gate | Result | Evidence |
|---|---|---|
| P0 reference hash | PASS — `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` | `p0ref-hash.log`, `p0ref-sdk8.log` |
| Release build | PASS — 0 warnings, 0 errors | `build.log`; independently re-run by coordinator and reviewer |
| Module graph | PASS — 31 modules, acyclic | `module-graph.log`; independently re-run |
| JavaScript syntax | PASS | `syntax.log`; independently re-run |
| Stale-count grep | PASS — empty | `stale-grep.log`; independently re-run |
| Starter count | PASS — 252 at 1920×1080 and 1280×720, single and multi | `tutorial-flow.log` lines 22/27/48/53 |
| Tutorial flow, zero failures | **FAIL — 40 passed / 6 failed** | `tutorial-flow.log` line 56 |
| Unmodified base flow | **FAIL — 36 passed / 10 failed; same six timeouts** | `base-tutorial-flow.log` line 56 |
| Part 1 driver runtime | NOT TESTED — edited and syntax-checked only | `syntax.log` |
| Independent review | **APPROVE** | `INDEPENDENT-REVIEW.md` |

Evidence root: `/media/jer/Files/CCF/Verification/Multi2DScen1Tutorial252-20261204/`.

## Independent review

- Reviewer: `codex/gpt-6.2-sol/medium` (different model family from the Claude builder).
- Review HEAD: `78b2a9cedb6cd390ad0968175bc9453e2fe42333`.
- Decision: `INTEGRATION DECISION: APPROVE`.
- Scope: carrying forward the scoped count reconciliation for a later integration decision; the
  zero-failure tutorial-flow gate remains outstanding.

## Known findings and limitations

1. **Flow gate open (material).** The six timeouts are `[data-pane-button="learn"]` in `intro` and
   step `mark` in `single`/`multi`, at both resolutions. They are pre-existing on the base and out of
   scope. They need a separate authorised task; do not call the tutorial flow accepted until passing
   evidence exists.
2. **Trailer parsing (non-blocking).** The builder commit contains
   `Executed-By: claudeAgent/claude-sonnet-5-5/medium` verbatim, but a blank line separates it from the
   final `Co-Authored-By` block, so `git interpret-trailers --parse` does not return it. No force-push
   was used to rewrite published history. Future commits should put all trailers in the final
   paragraph.
3. **Review-document clerical note.** `INDEPENDENT-REVIEW.md` records attempt
   `att-scen1-tut252-review-1`; the actual dispatched attempt was `att-scen1-tut252-review-2` after
   attempt 1 failed pre-launch with a Code Mode syntax error. The review was performed under attempt 2.
   The decision is unaffected.
4. **Part 1 runtime not exercised.** `drive-tutorial-part1.mjs` assertions were updated and
   syntax-checked but the driver was not run.

## Clarification returns

Three were recorded, two avoidable:

1. Missing pinned-P0 reference setup (`build/build-p0-core-ref.sh`) — avoidable via a baseline build.
2. P0 DLL hash mismatch because the setup ran from the worktree root (SDK 10.0.114) instead of inside
   `Tools/MultiRackSitkaP1Lab` (SDK 8.0.133) — avoidable via the same preflight.
3. Owner decision on whether a pre-existing red flow gate blocks publication — not avoidable; it
   required running the suite.

The reusable improvement: preflight must run the named suite on the untouched base, run
`build/build-p0-core-ref.sh` from inside the lab directory, and assert the `.p0ref` hash before
dispatch.

## Next authorized action

**Do not merge.** The only next action authorised by this handoff is a later, separate decision on
integration. Before any flow acceptance, a separate task must diagnose and fix the six pre-existing
tutorial-flow timeouts and produce passing evidence. The count reconciliation itself is approved for
carry-forward.

Review branch contents: `INDEPENDENT-REVIEW.md`, `REVIEW-PACKET.md`, `BUILDER-PACKET.md`,
`routing-ledger.jsonl`, and this handoff. The feature branch remains the code candidate at
`481d5438`.

Stop conditions for any successor: candidate HEAD differs from `481d5438`, a forbidden path appears,
the 252 evidence cannot be reproduced, or the flow gate is claimed green without a passing run.
