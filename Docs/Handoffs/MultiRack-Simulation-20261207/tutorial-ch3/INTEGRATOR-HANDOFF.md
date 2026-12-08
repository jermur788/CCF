# INTEGRATOR HANDOFF — Tutorial Chapter 3: Timber, Costs & Woodland Habitat

**Status:** PASS — READY FOR INTEGRATION. Not merged by this lane.
**Lane:** `tutorial-ch3` · task `multi-2d-tutorial-ch3-timber-habitat-v1` · decision `tch3-20261207-d1`

| Item | Value |
|---|---|
| Repository | `https://github.com/jermur788/CCF` |
| Base | `origin/integration/2d-sim` @ `1260a798008998fe7b6309b0f446e905d0850f62` |
| Feature branch | `feat/multi-2d-tutorial-ch3-timber-habitat-v1` @ `6b0e3cfcf2df1aa8862e539a2d060fca30f846f6` |
| Review branch (docs only) | `review/multi-2d-tutorial-ch3-timber-habitat-v1` @ `ae58ab78` |
| Protected | `origin/main` `bdeb6a324acaf4129c10fb0846faac8b64974360` — untouched throughout |

## What this delivers

Chapter 3 is authored as a seven-step lesson and registered in the curriculum menu.

Read steps: `stand-economics`, `three-destinations`, `habitat-and-deadwood`.
Action steps: `propose-release`, `review-quote`, `execute-plan`, `advance-and-review`.

Teaching content: Money on, €12,000 opening cash and 40 landowner hours (engine defaults), the €2,500 contractor job floor, the three felling destinations and their true economics (all three are felled by the same grouped contractor job at the same rate, so felling is never free), Habitat Tree protection as it actually behaves, and a self-funding grouped thinning reviewed in History.

Files (against base): the lesson, a comment-only line in `curriculum.js`, the new `tests/tutorial-ch3/chapter3.test.mjs`, and this handoff directory. No `Core`, panel, map, mode, `store.js`, `main.js`, `checks.js` or `runner.js` change.

## Owner decisions applied

- **D1** — steps 1–3 are read steps with no engine check, because `tutorial/checks.js` is outside the fence and no existing check reads the active lens, a Fell destination or a Habitat Tree.
- **D2** — Chapter 3 re-declares Chapter 1's exact starter recipe so it is independently startable with Money on.
- **Split decision** — step 6 was split into `execute-plan` and `advance-and-review`, because a single "year > baseline" check could be satisfied by time advanced before the felling (reviewer-reproduced Year 25 → 26 with the plan kept). `advance-and-review` has no `baselineFrom`, so its baseline is captured after execution.

## Verification

Independently re-run by the coordinator at the final head, not taken from worker reports:

| Gate | Result |
|---|---|
| `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Build succeeded, 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 39 modules, acyclic, 1 script tag |
| `node tests/intro-three-page/check-intro-contract.mjs` | 128 / 0 |
| `node tests/tutorial-planting/chapter2.test.mjs` | 52 assertions PASS |
| `node tests/tutorial-ch3/chapter3.test.mjs` | PASS, 19 assertion groups |
| `node tests/encyclopedia/encyclopedia.test.mjs` | 29 / 0 |
| `node tests/theme/theme.test.mjs` | 27 PASS |
| Hygiene | `git diff --check` clean; `.p0ref` sha256 `9a99f781…1934b3` unchanged; `origin/main` untouched |

Three mutation guards were reproduced in scratch copies outside the lane: a fabricated score sentence, `baselineFrom` re-added to `advance-and-review`, and the old step-4 destination sentence re-added. Each fails the suite at its own assertion and passes again when restored.

## Review chain

| Pass | Head | Verdict |
|---|---|---|
| R1 `INDEPENDENT-REVIEW.md` | `190dace2` | NEEDS CHANGES — 1 blocking, 3 major, 2 minor |
| R2 `INDEPENDENT-REVIEW-R2.md` | `d1fb10f8` | NEEDS CHANGES — six fixed, 1 major + 2 minor new |
| R3 `INDEPENDENT-REVIEW-R3.md` | `638a49de` | NEEDS CHANGES — major fixed, 2 minor |
| R4 `INDEPENDENT-REVIEW-R4.md` | `6b0e3cfc` | **PASS — READY FOR INTEGRATION** |

Reviewer route: Codex GPT-6.2 Sol, medium effort, fresh context each pass, independent of the Opus builder. All four reports are on the review branch.

## Known limitations — do not integrate while believing otherwise

1. **No rendered playthrough exists.** No browser run, no engine-backed end-to-end pass of steps 4–7, no screenshots. All behavioural evidence is synthetic snapshots through the real `runner.js` and `evaluateCheck`, plus source tracing. A rendered check in the integration environment is still owed.
2. **Step 7 can ask for one extra year** if time advanced between the felling and the step opening (including Pause → Resume). It fails closed and never credits pre-fell time. Documented in the lesson header and the handoff.
3. **Step 5 can auto-complete on resume** if the plan was approved while paused; destinations then show read-only. The lesson header wording is slightly stronger than that edge case (R4 caveat).
4. **Net cash and the 15–20% band are taught, not gated.** A loss-making plan still completes steps 5 and 6.
5. **Steps 1–3 have no engine check** (D1) — a player can skip them with Continue.
6. **Chapter 1 still calls the Habitat designation "permanent"** (`01-reading-releasing.js:132–134`). The engine disagrees, and Chapter 3 now says so correctly. Out of this fence; needs its own small correction or the two chapters will contradict each other.

## Integration instructions

Combine `feat/multi-2d-tutorial-ch3-timber-habitat-v1` into `integration/2d-sim` with the normal single-integrator flow. Re-run the eight gates at the combined head. Do not merge to `main` from this lane. The review branch is documentation only and should not be combined.

If the combined head also carries another lane's tutorial changes, re-run Chapter 1, Chapter 2 and the intro contract in full, since all three share `curriculum.js` and `runner.js`.
