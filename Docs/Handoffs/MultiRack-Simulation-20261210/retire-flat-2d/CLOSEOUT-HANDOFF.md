# Closeout — retire the flat stand map (runtime-only waiver)

- Branch: `closeout/multi-2d-retire-flat-2d-v1`, based on the feature tip `e2b30043c3741cac57ff1a8375e5d39bff243f93`
- Pinned base: `a973357b94fc3555c6d4e480234af6e4ca68022d` (`origin/integration/2d-sim`)
- Feature branch under closeout: `feat/multi-2d-retire-flat-2d-v1` at `e2b30043c3741cac57ff1a8375e5d39bff243f93`
- Status: **accepted on a runtime-only waiver; NOT merged**
- Integration: a single integrator combines the feature branch onto `origin/integration/2d-sim`. This document, the review branches and the builder handoff are records only and must not be merged.

## 1. What is accepted, and what is not

Accepted: the runtime change. The angled 2.5D stand view is the sole stand view in `Tools/MultiRackSitkaP1Lab/src/Ui/multi`. The flat 2D SVG renderer, the 2D/2.5D view-mode switcher and its state are gone; the page mounts the stand adapter directly and shows an honest in-viewport notice when WebGL2 is unavailable or its context is lost.

Not accepted: two legacy browser/CDP drivers remain broken. They are listed in section 5 and are **not** passing coverage. No gate in this packet could execute them, because the packet forbids starting a server. The product owner accepted this residual risk rather than authorising a third repair pass.

No merge, rebase, force-push or history rewrite was performed by the coordinator, the builder or either reviewer. `origin/integration/2d-sim` stayed at `a973357b94fc3555c6d4e480234af6e4ca68022d` and `origin/main` stayed at `bdeb6a324acaf4129c10fb0846faac8b64974360` throughout.

## 2. Provenance

| Role | Route | Thread |
| --- | --- | --- |
| Coordinator (read-only preflight, worktrees, provenance, audit, this closeout) | DeepSeek V4.1 Flash (`opencode-go`) | this thread |
| Builder, attempt 1 — failed on a provider 429 before completing | Claude Opus 5.5 (`claudeAgent`) | `att-20261210-0928-01` |
| Builder, attempts 2 and 3 — implementation and bounded repair | GPT-6.2 Sol (`codex_3`), high reasoning | `att-20261210-0944-02`, `att-20261210-1045-repair` |
| Independent reviewer, round 1 | Gemini 4 Neon (`antigravity_2`), high thought level, separate worktree | `att-20261210-1015-review` |
| Independent reviewer, round 2 (focused re-review) | Gemini 4 Neon (`antigravity_2`), high thought level, separate worktree | `att-20261210-1105-rereview` |

The failed Opus attempt is not padding: it produced the untracked `src/Ui/multi/map/map-key.js` that the second builder completed. That file is real work from a terminated run and was preserved, not discarded.

Reviewer separation: the reviewer route differs from the implementing route in both rounds, and each review ran in its own worktree on its own branch. Round 2 used the same provider as round 1 but a fresh thread, fresh context and a separate worktree; it is a re-review of the repair, not a continuation of the first review.

## 3. Commits and review records

| Ref | SHA | Content |
| --- | --- | --- |
| base | `a973357b94fc3555c6d4e480234af6e4ca68022d` | `origin/integration/2d-sim` at packet start |
| `feat/multi-2d-retire-flat-2d-v1` | `392a680a041e6fc755f89b330d66bb8b522a029d` | implementation |
| `feat/multi-2d-retire-flat-2d-v1` | `0cbecf9e712054cecf9687582e48b663792ccbd8` | builder handoff document |
| `feat/multi-2d-retire-flat-2d-v1` | `e2b30043c3741cac57ff1a8375e5d39bff243f93` | bounded repair of REV-B1 and REV-B2a–e |
| `review/multi-2d-retire-flat-2d-v1` | `e916c7e141eacff2cd764996b500cb1aee47f09f` | `INDEPENDENT-REVIEW.md`, round 1 |
| `review/multi-2d-retire-flat-2d-v1-r2` | `980eed711631a13ef548e4a2a75aad2d1381a5a8` | `INDEPENDENT-REVIEW-R2.md`, round 2 |
| `closeout/multi-2d-retire-flat-2d-v1` | this commit | this document |

The review branch was not rewritten between rounds, because force-push and history rewrite are not permitted. Round 1 keeps its `NEEDS CHANGES` verdict on `review/multi-2d-retire-flat-2d-v1` as history; round 2 sits on `-r2`.

## 4. Verbatim review verdicts

Round 1, reviewed `0cbecf9e`, on `review/multi-2d-retire-flat-2d-v1` at `e916c7e1`:

```text
INTEGRATION DECISION: NEEDS CHANGES
```

Round 2, reviewed `e2b30043`, on `review/multi-2d-retire-flat-2d-v1-r2` at `980eed71`:

```text
INTEGRATION DECISION: NEEDS CHANGES
```

Both verdicts stand as recorded. The owner's runtime-only waiver accepts the residual defects described in section 5; it does not convert either verdict into an approval.

Round 1 blocking findings, all repaired and independently confirmed fixed in round 2:

- **REV-B1** — live non-2D coverage deleted from `tests/tutorial-planting/chapter2.test.mjs` (single-title check, Chapter 1 camera copy, the whole Overlays spotlight contract) while `src/Ui/multi/tutorial/runner.js` still implemented the behaviour. Restored: 346 source call sites at base, 323 at `0cbecf9e`, 346 at `e2b30043`; runtime tally 48 to 52.
- **REV-B2a–e** — five edited 2.5D browser drivers broken by the original edit, all inside template-literal strings that `node --check` cannot see: escaped `${CANVAS}` in `mg-cdp.mjs`, escaped `${DIAG}` in `drive-mg.mjs`, `st.crowns` against a renamed `standMounted` in `drive-view25d-slice.mjs`, dangling `mountMs`/`assetReadyMs`/`cycles` in `perf-view25d-assets.mjs`, and `#candidate-halos` SVG probes in `drive-ui-controls.mjs`.

## 5. KNOWN-BROKEN DRIVERS — owner-waived, must not be counted as passing

These two drivers are broken at `e2b30043`. They are legacy CDP/browser drivers that cannot run under this packet's no-server constraint, which is why no gate here caught them. Anyone running the CDP suites will see them fail. Treat them as **broken, not as coverage**.

### REV-B3 — `tests/tutorial-part1-ui/drive-tutorial-part1.mjs`

Introduced by the repair commit itself.

`waitFor` (lines 109–114) evaluates its argument synchronously:

```js
if (await evaluate(cdp, 'Boolean(' + expression + ')').catch(() => false)) return true;
```

The repair passed four `(async () => …)()` expressions into it, at roughly lines 410, 582, 669 and 1216. In the page, `Boolean(<Promise>)` is `true` on the first poll, so each of those waits returns immediately without waiting for anything. The same repair also removed a `sleep(300)` before `rackRuler(cdp, rack2)`.

Effect: the tutorial driver can proceed while the page is still busy, producing flaky or false-passing sequences rather than a clean failure.

### REV-B4 — `tests/map-first-lenses-ui/drive-map-first-lenses.mjs`

Missed by the repair sweep, and the repair handoff claims otherwise.

Lines 502, 509, 512, 523 and 533 query `[data-lane-border]`. That attribute was emitted only by the deleted `src/Ui/multi/map/renderer-svg.js` (line 731 of the base blob). The wait at line 502 therefore cannot succeed and times out after 25 s. Line 321 additionally passes an async expression into the same synchronous `Boolean(...)` `waitFor` wrapper (line 114), the REV-B3 defect class.

Note for the record: `BUILD-HANDOFF.md` lines 122 and 154 state that the removed-SVG selector sweep over edited files returned empty. For this file it did not. The claim was wrong, not merely optimistic.

### Non-blocking, also waived

- **REV-NB7** — fixture-2 `Page.navigate` canvas race in `tests/view25d-assets/perf-view25d-assets.mjs` (lines 85–88).
- **REV-NB8** — unused `.tutorial-halo` reference in `tests/tutorial-part1-ui/drive-tutorial-part1.mjs` (line 680).
- Stale Node version wording at `BUILD-HANDOFF.md` line 85.

### If a later packet repairs them

Smallest sufficient change, all inside `tests/**`:

1. Make `waitFor` await async expressions, or pass only synchronous predicates. The one-line cause is the `'Boolean(' + expression + ')'` wrapper in each driver that defines its own `waitFor`.
2. Restore the removed `sleep(300)` before `rackRuler(cdp, rack2)`, or replace it with a real awaited condition.
3. Replace the five `[data-lane-border]` probes with stand diagnostics for the same two-rack border expectation, or retire those assertions explicitly as flat-2D-only and say so in the handoff.
4. Re-run the CDP suites against a live server before claiming the drivers pass. A parse check cannot detect any of these.

## 6. Verification actually observed

Run with native Linux Node `v22.22.1` at `/home/jer/.local/node/bin/node` and .NET `8.0.134` at `/home/jer/.dotnet/dotnet`. The `node` on the default WSL PATH is a symlink to the Windows `node.exe` (v26.13.1) and fails these suites with `ERR_INVALID_PACKAGE_CONFIG`; it must be bypassed.

| Gate | Observed |
| --- | --- |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 41 modules, acyclic, all reachable, 1 module script tag |
| `tests/view25d-slice/run-view25d-slice-linux.sh` (`SKIP_DRIVE=1`) | 26 passed, 0 failed (U01–U26) |
| `tests/crop-turntable/turntable.test.mjs` | 47 passed |
| `tests/intro-three-page/check-intro-contract.mjs` | 142 passed, 0 failed |
| `tests/theme/theme.test.mjs` | 26 passed |
| `tests/candidate-cycling/candidate-cycling.test.mjs` | 73 passed, 0 failed |
| `tests/custom-woodland-ui/compact-frame.test.mjs` | 251 passed, 0 failed, 1 skipped |
| `tests/tutorial-planting/chapter2.test.mjs` | 52 passed |
| `tests/encyclopedia/encyclopedia.test.mjs` | 29 passed, 0 failed |
| `tests/playtest-ch1-ch2-fixes/fixes.test.mjs` | PASS (contracts 2.1–2.6) |
| `tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | 44 passed |
| `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | 34 passed |
| Dead-reference greps (`renderer-svg`, `svgRenderer`, `view-mode-2d/25d`, `data-view-mode`, `view-switch`, `2D Map`) | empty |
| `git diff --check` | clean |
| `sha256sum .p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, unchanged |

Pre-existing failures at the pinned base, reproduced and not attributable to this branch: `tests/view25d-assets/test-asset-geometry.mjs` (stops after 18 passes), `tests/view25d-assets/test-asset-log-orientation.mjs` (stops after 3 passes on a null fallen-log model), and 4 of 119 checks in `tests/view25d-management-graphics/test-mg-units.mjs` (`GR-U01`, crown height above H, `SP-U14`, `UC-U10`).

### Not tested, and therefore not certified

Live HTTP/CSP serving, `tests/ui-smoke-multiarea.sh`, live CDP and browser runs, real WebGL2/GPU rendering, performance captures, `build/2d-gate/selftest.sh`, the full `2d-gate`, `Core.Tests`, `Phase1Save.Tests`, and Unity. The packet directed these to be skipped, and the no-server constraint made the browser ones impossible. No claim in this document depends on them.

## 7. Removed, added and updated

Removed runtime file: `src/Ui/multi/map/renderer-svg.js`.

Added runtime file: `src/Ui/multi/map/map-key.js` (Map Key, overlay legend, symbol art and screen-reader captions extracted from the retired renderer; completed from the interrupted first attempt).

Updated runtime files: `src/Ui/MultiRoutes.cs`, `src/Ui/SitkaP1.Ui.csproj`, and under `src/Ui/multi/`: `candidate-cycling.js`, `main.js`, `map/contract.js`, `map/view25d/adapter.js`, `map/view25d/competitor-badges.js`, `map/view25d/geometry.js`, `map/view25d/turntable.js`, `multi.css`, `multi.html`, `store.js`, `tutorial/lessons/01-reading-releasing.js`.

Retired test files: `tests/map-ring-polish/drive-crop-ring.mjs` and `tests/map-ring-polish/run-crop-ring.sh` (the suite was flat-2D-only). All other test changes are prunes or retargets inside retained files, itemised with before/after counts in `BUILD-HANDOFF.md`.

The full change is 49 files at `392a680a` plus a repair confined to 9 test files and the builder handoff at `e2b30043`. No file outside the packet's fence was touched: nothing under `src/Core`, `src/Ui/wwwroot`, `Assets`, `Packages`, `ProjectSettings`, `Docs/Project`, `build` or `.p0ref`.

## 8. Instructions to the integrator

1. Combine `feat/multi-2d-retire-flat-2d-v1` at `e2b30043c3741cac57ff1a8375e5d39bff243f93`. Do not merge `review/*` or `closeout/*`; they are records.
2. Expect the runtime change to be clean: build 0/0, module graph PASS at 41 modules, zero dead references.
3. Do not treat `tests/tutorial-part1-ui/drive-tutorial-part1.mjs` or `tests/map-first-lenses-ui/drive-map-first-lenses.mjs` as passing. Section 5 lists exactly what is wrong and the smallest fix if you choose to repair rather than waive.
4. The two removed `tests/map-ring-polish` files are intended deletions, not lost work.
5. Re-run the CDP suites against a live server before any claim of browser-level verification.
