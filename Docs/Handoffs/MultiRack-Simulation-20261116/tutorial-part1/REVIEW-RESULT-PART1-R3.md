# Review result: Tutorial Part 1, narrow re-review R3 (R2-1 driver repair)

**Verdict: APPROVED WITH NOTES.**
**R2-1: CLOSED** for the nine drivers I could run. Two drivers (`jay-windstorms-part2-ui`, `Ui/standing-deadwood-part2`) are **NOT TESTED**; see section 5.

Reviewer: Claude Sonnet 5.5, fresh read-only session. Implementer was GPT-6.2 Sol and the repairers were Claude Opus 5.5. I did not re-open F1 to F4.

## 1. Subject and setup

| Item | Value |
|---|---|
| Candidate | `ac0aac6121af760cbeba6a880da398a6bc5a8fbb` (confirmed with `git log -1 --format=%H`) |
| Compared against | `906c2584` (the R2 candidate) for the diff; `523e2e59` for the base runs |
| Host | WSL2 Ubuntu, fresh worktree `CCF-TutorialP1-R3-20261201`, local branch `rereview2/tutorial-part1` (created with `--no-track`; `.git/config` not edited) |
| Pinned Core | copied `.p0ref`; `SitkaLab.Core.dll` SHA-256 `9a99f781…1934b3` equals its `.sha256` sidecar |
| Toolchain | `~/.dotnet/dotnet` 8.0.134; Windows Node and Windows Edge for the Edge drivers; WSL Node v26.14.0 (login-shell PATH) for the smoke suite |
| Builds | Debug UI for drivers; Release UI for `tests/tutorial-part1-ui` (its runner requires Release). Each: 0 warnings, 0 errors |
| Worktree state | clean throughout (`git status --short` empty after every run) |

## 2. Candidate diff `906c2584..ac0aac61`

- 13 files, 226 insertions, 13 deletions.
- 11 driver files under `Tools/MultiRackSitkaP1Lab/tests/**`, the new `tests/shared/tutorial-opening.mjs`, and the handoff markdown.
- `git diff --name-only | grep -c "src/\|specs/\|package\|\.csproj\|ProjectSettings"` prints `0`.
- No file outside `tests/` and `Docs/Handoffs/`. **PASS.**
- Three commits (`6d2cd6a7`, `06fec81f`, `ac0aac61`), author field `Claude Opus 5.5`.

## 3. Check (a): is R2-1 closed?

My own runs on `ac0aac61`, both viewports each:

| Driver | R2 base | R2 candidate | **This run (R3)** |
|---|---|---|---|
| `map-first-lenses-ui/run-map-first-lenses-edge.sh` | 56/0 | aborted | **56/0** (1920x1080 32 and 1280x720 24; exit 0) |
| `phase2b2b-ui/run-phase2b2b-edge.sh` | 66/0 | aborted | **66/0** (1280x720 29/0; exit 0) |
| `phase2b2a-economy-ui/run-economy-edge.sh` | 71/3 | aborted | **71/3**, exit 1 (1280x720 41/2; the 1920x1080 leg has the other 1) |

I also re-ran the base (`523e2e59`, Debug UI, same `.p0ref`) for `phase2b2a` myself: **71/3**, and the three failures are the same three strings, `Quote panel verified (...) "hasDisclaimer":false`, at `vp1920`, `vp1280` and `ma1-check`. They are identical to the candidate's. They are pre-existing and not caused by this repair. No FATAL in either.

**R2-1 is CLOSED.** All three formerly aborting drivers reach their end and match their base numbers.

Not reproduced: the intermittent `phase2b2b` 1920x1080 save-leg timeout reported by the repairer. I ran the driver once and it passed 66/0. One passing run neither confirms nor refutes an intermittent fault.

## 4. Check (b): does the shared helper mask a product regression?

I read `tests/shared/tutorial-opening.mjs` in full and cross-checked it against `src/Ui/multi/tutorial/persistence.js`.

**What it does.** `seedTutorialOpeningNone(cdp)` registers one `Page.addScriptToEvaluateOnNewDocument` script that writes `ccf.multi.tutorial.v1` = `{schemaVersion:1, opening:'none', activeLessonId:null, lessons:{}, simplifyOverride:false}` **only if the key is absent**. That is exactly `freshState()` with `opening:'none'`, and it satisfies `validState()` (`schemaVersion === 1`, `OPENINGS.includes('none')`, boolean `simplifyOverride`). It touches no product code and no network. It sets the state of a returning player who chose "Start without guidance".

**Verdict on masking.** It pre-sets one persisted state. It does not disable a product behaviour. The real tutorial code still loads, reads storage, validates it and renders. Concerns, one at a time:

1. *Could it hide an opening-dialog regression?* In the 11 drivers, yes by design: the dialog is never shown. The dialog is covered by `tests/tutorial-part1-ui`, which does **not** import the helper (confirmed: its imports are only `node:` modules, and a grep finds the helper in exactly the 11 other drivers). That suite opens a fresh profile and asserts the dialog open, the three labels, and `none` / `controls` / `guided` flows (`drive-tutorial-part1.mjs:242-246, 367-379, 981`). It still passes at **436/0**.
2. *Could it hide a persistence regression?* The returning-player path is itself tested in that suite: `R08 Start without guidance closes the modal and records it` and `R08 modal stays closed after reload` (`:373-379`), plus recovery from invalid storage (`:981`). If `persistence.js` stopped accepting this shape, the helper's guard fails (next point).
3. *Does the guard fail loudly?* I tested this directly with throwaway copies outside the repo (worktree untouched), run against a real server and Windows Edge:

| Probe | Result |
|---|---|
| Control: unmutated helper | driver renders and PASS lines appear (MLUI-12, MLUI-02, MLUI-09, MLUI-01/10) |
| Mutant A: seed disabled (`return;` before the CDP call) | `FATAL Error: tutorial opening dialog not suppressed at map-first-lenses first load ({"dialogPresent":true,"dialogOpen":true,"stored":null})`, exit 1 |
| Mutant B: seed with `schemaVersion: 2` (rejected by `validState`) | same FATAL, `stored` shows the schemaVersion 2 string, dialog open, exit 1 |

   The failure names its cause and does not surface as a blocked click.
4. *Residual gap.* Those 11 drivers now never run with the tutorial in `guided` or `controls` state, so interaction between an active lesson and, say, the History or economy flows is not covered by them. That was equally true on base, and the tutorial suite owns lesson behaviour.

**Conclusion:** the helper is an honest returning-player seed, kept out of the tutorial suite, with a guard that fails loudly. It does not mask a product regression.

### Note N1 (minor): guard placement in the economy driver
In `drive-economy.mjs:590-591` the guard sits **after** `await runSuite(cdp)`, while the label says `'economy first load'`. In every other driver it follows the first render. If the seed broke there, the suite would stop on an earlier click timeout instead of the clear message, so the guard adds less in that one driver. Not a defect in the pass numbers; worth moving above `runSuite` when next touched.

## 5. Check (c): are the predicate changes honest?

I checked each new predicate against the string the product renders (`src/Ui/multi/**`):

| Driver | New assertion | Product source | Honest? |
|---|---|---|---|
| economy `:248`, 2b2b `:227` | `#history-detail-pane [data-history-section="not-recorded"] h3` text `=== 'What History does not record'` | `time-history.js:593` | yes, exact `===` |
| economy `:254-258`, 2b2b `:234-238` | row whose `strong` is `Financial records`; pill `=== 'Not recorded'`; `:scope > span` `=== 'Financial records are unavailable with Money Off.'` | `time-history.js:26` (`HISTORY_DISCLOSURES.FinancialLedger`), `:16` (`'Not recorded'`), `:595-600` (row structure) | yes |
| economy `:500` | `.history-pills .prov-pill` `=== 'Recorded at the time'` | `time-history.js:11` and `:508` | yes, and stricter than the old `txt.includes('RECORDED')`, which also matched `NOT RECORDED` |
| lenses `:581-585` | blocking `.alert-custom-parts` children `[0]` `=== 'Could not skip to review'`, `[1]` `=== 'The Work Plan is still open. Execute, cancel or remove pending or approved work before skipping ahead.'` | `time-history.js:127-130`, `store.js:112`, `api.js:562` (`alert-custom-parts`) | yes |
| lenses `:618` (MLUI-05) | `announced === 'Could not skip to review. The Work Plan is still open. Nothing changed.'` | `time-history.js:135` | yes |

All are strict equality on a specific element, none is a loose `includes`, and none can be true on the old wording (`WorkPlanOpen`, `FinancialLedger`, `NOT RECORDED`, `Not Recorded in 2D History`, which the product no longer renders). I did not mutate the product to prove the old text fails; I relied on source reading plus the drivers passing on the current product. The two extra predicates (economy `:500`, lenses `:618`) were not named in R2-1; they are the same Guardrail 7 replacements and are correct.

## 6. Other required checks

| Check | Result |
|---|---|
| `tests/tutorial-part1-ui/run-tutorial-part1-edge.sh` (Release, groups 1-4) | **OVERALL: PASS (436 passed, 0 failed)**; 1920x1080 210/0, 1280x720 210/0 |
| `bash tests/ui-smoke-multiarea.sh` | **OVERALL: PASS (377 passed, 0 failed)** |
| `jay-windstorms-part2-ui`, `Ui/standing-deadwood-part2` | **NOT TESTED.** `/usr/bin/chromium` is absent (confirmed `ls /usr/bin/chromium`). The handoff does not claim a pass for either: its matrix lists both as `NOT RUN` ("fix applied, `node --check` only") and its "Still open" section asks for one real run each. I did not run them and make no claim. |

Run mistakes on my side, disclosed: my first attempt at the tutorial suite and the smoke suite exited at once (`exit 2`) because I had not built Release and had no `NODE` in a non-login shell. No product result came from those attempts. I fixed the environment (Release build; login-shell `node` v26.14.0) and re-ran; the numbers above are from the re-run. My first mutation probe also omitted the `/multi` path suffix, so its control failed with a render timeout; that run was discarded and the probes above are from the corrected script.

## 7. Notes carried forward (do not block approval)

1. `jay-windstorms-part2-ui` and `Ui/standing-deadwood-part2` NOT TESTED (no Chromium). Each received the same seed and guard; they need one real run on a host with Linux Chromium.
2. The `phase2b2b` 1920x1080 save-leg timeout reported once by the repairer is unexplained and not reproduced by me.
3. N1 above: move the economy guard before `runSuite`.
4. Pre-existing base failures, unchanged by this repair: `phase2b2a` 3 (reproduced by me on base), and `phase1-time-history-ui` and `phase2a-ui` (per the repairer's matrix; I did not run them).
5. From earlier rounds, not re-opened: F5 north ruler labels; R13 Tab order unverified; plan section 8 file-boundary update owed to the integrator.

## 8. What I did not verify

- `phase1-save-ui`, `phase1-time-history-ui`, `phase2a-ui`, `s0c-parity`, `birch-alder-part2-ui`, `scots-pine-part2-ui`: not run by me. The repairer's matrix reports each equal to base; I have not reproduced it.
- Core (360) and Save (99) test projects, `tests/ui-smoke.sh`, `build/2d-gate/selftest.sh`, S0a asset identity, `js-reconstruct.mjs`, Unity: not run.
- F1 to F4: not re-opened, as instructed.
- No predicate mutation against the old product text; no manual screen reader or physical display check.
- Evidence files live outside the repository under `/home/jer/ccf-r3-evidence-20261201/`.
- Scratch base worktree `CCF-TutorialP1-R3-BASE-20261201` (detached at `523e2e59`) was created for the base run and left in place.

## 9. Disposition

- **R2-1: CLOSED.** Three formerly aborting drivers now reach their ends at both viewports and equal their base results (56/0, 66/0, 71/3 with the same three pre-existing failures).
- **Verdict: APPROVED WITH NOTES.**
