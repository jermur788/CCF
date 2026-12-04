# Coordinator reconciliation — UI colour scheme switcher (Step 1)

Status: **COMPLETE FOR THIS RUN — VERIFIED at the reviewed candidate, independent review APPROVE, NOT MERGED.**
Decision id `owc-ui-color-20261204-01`; task `ui-color-scheme-v1`; owner one-shot packet of 2026-12-04.

## Revisions

| Ref | Commit | Note |
|---|---|---|
| Base | `610d9296f3b1d4fa39750d4bd8776a3fe650557d` | `origin/integration/2d-sim` |
| Source candidate | `0fe9eafa1a4647c8fc2cc3df411093281dcc22f4` | approved source + tests |
| Feature branch tip | `72891d9374441dec14e1c6829ed40f88ff01f00b` | `feat/multi-2d-ui-color-scheme-v1`; only docs/evidence/ledger after the source commit |
| Review branch tip | `4b4433b7703f4bb270ee46013d0bfa5a9f52fa41` | `review/multi-2d-ui-color-scheme-v1`; `INDEPENDENT-REVIEW.md` only |

Reviewer: OpenAI Codex GPT-6.2-sol, medium effort, own worktree, read-only on source. Different model family from the
Claude author. `INTEGRATION DECISION: APPROVE`, 0 blocker / 0 high / 0 medium / 2 low / 1 nit.

## Gate matrix (independently observed)

| Gate | Result | Evidence |
|---|---|---|
| Module graph | **PASS** | `MODULE-GRAPH PASS: 31 modules, acyclic, all reachable from main.js, 1 module script tag` (builder, coordinator, reviewer) |
| Pinned .NET 8 Release build | **PASS** | 0 warnings, 0 errors; reviewer rebuilt independently with the pinned `.p0ref` (`9a99f781…`) |
| Targeted theme test | **PASS** | 13 checks; lowest palette contrast independently recomputed as 4.6533:1 (Spruce faint on panel-3) |
| Compact-frame legacy gate | **FAIL, unchanged at base** | 11 passed / 241 failed on base and candidate; see correction below |
| Allowed paths / protected scope | **PASS** | 16 files in the full diff, all inside the packet allowlist; no Core, 2.5D, tutorial, Assets, Packages, ProjectSettings, Docs/Project, main.js, routes, csproj or gate edits |
| Status accents constant | **PASS** | every pre-existing colour declaration byte-identical; accents never redefined per theme |
| Rendered header fit (coordinator, static fixture) | **PASS (limited)** | 1280×720 and 1920×1080, pill inside the map panel, no horizontal overflow, both themes |
| First-paint ordering / no white frame on reload | **NOT TESTED** | settled colours only; the module is deferred |
| Fully populated live layout, native keyboard, screen reader, zoom, forced colours, composited contrast | **NOT TESTED** | outside this run's evidence |

## Correction to the builder handoff (finding NIT-1)

`BUILDER-HANDOFF.md` and `evidence/NOTES-p0ref-and-compact-frame.md` describe the compact-frame failure as an
uninvestigated environment failure. The reviewer found the actual cause: the tracked harness expects the error prefix
`Unreadable lane data: ` (`tests/custom-woodland-ui/compact-frame.test.mjs:382`) while `src/Ui/multi/api.js:115` emits
`Unreadable rack data: `. Changing only that expectation in a disposable copy turns both base and candidate green
(252 passed / 0 failed). The checked-in gate still fails, and the failure is **pre-existing and unrelated** to this
change; it is a stale assertion in the legacy harness, not an environment fault and not a regression. This paragraph
supersedes the handoff's attribution; the handoff is left as written for audit.

## Accepted residuals (no repair in this run)

- **LOW-1 — Node-only warning.** Importing `store.js` under plain Node v26 emits
  `ExperimentalWarning: localStorage is not available because --localstorage-file was not provided.` because the module
  guard touches `globalThis.localStorage`. The fallback is safe and browser behaviour is correct. A guard on a usable
  browser document would remove the noise; it is a source change after approval, so it is deferred rather than slipped in.
- **LOW-2 — Structural test assertions are weaker than their labels.** The group-membership check is relative, the
  `width: auto` match is unanchored, the accent filter duplicates the token allowlist, and the blocked-write case models a
  throwing getter. Behaviour is still exercised by the six storage/fallback cases and was independently reproduced by the
  reviewer; tightening the assertions is a test-only follow-up, not a defect in the shipped behaviour.
- **NIT-1** — the attribution error above; corrected in this document.

## Routing and deviations (full detail in `routing-ledger.jsonl`)

- Attempt 1 `att-ui-color-01` — implementation, Claude Sonnet 5.5 medium. Returned BLOCKED (missing `.p0ref`, legacy
  gate). Coordinator resolved the build prerequisite by staging the hash-pinned qualified artifact after a local rebuild
  produced a different binary; recorded in `evidence/` and in the commit that added `coordinator-evidence/`.
- Attempt 2 `att-ui-color-02` — docs/evidence repair, same writer, same worktree. **Deviation:** its write-ahead
  `PREPARED` line was recorded after dispatch; disclosed in the ledger.
- Attempt 3 `att-ui-color-review-01` — independent review, Codex GPT-6.2-sol medium. **Deviation:** the same write-ahead
  omission, disclosed in the ledger. Reviewer identity observed as requested/resolved/executed `codex_3 / gpt-6.2-sol`.
- Zero clarification returns from any worker; no owner-only decision surfaced during execution.

## Stop boundary

Not merged, not rebased, no PR opened, no history rewritten, no force push. `origin/main` untouched. The feature and
review branches are published for the owner or Manager to integrate under the normal process. Integration is **not**
claimed by this run.
