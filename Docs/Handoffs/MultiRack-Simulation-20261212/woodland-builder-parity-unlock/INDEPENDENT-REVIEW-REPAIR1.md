# Independent Focused Re-Review (Repair 1) — Woodland Builder Parity & Permanent Unlock (2026-12-13)

```text
RE-REVIEW METADATA
Reviewer:         antigravity/gemini-4-neon/high (independent cross-family, fresh context)
Routing decision: dec-rereview-woodland-builder-parity-unlock-20261213-01
Attempt:          att-rereview-woodland-builder-parity-unlock-20261213-01
Feature branch:   feat/multi-2d-demo1-parity-permanent-unlock-20261212-v1
Reviewed HEAD:    830ce3d707d4d04dc5f159dc67a008045eefcf81 (Repair 1 code 7c8a751e + handoff 830ce3d7)
Previous review:  d078675206308f590f1143937e2eceeae0681d88 (over 96e68cbfc97c36d5f539bbf3da9a247ee84430c2)
Base commit:      9986ea83a3b533ef6ac510b558f3c28fafe5506d
Merge check:      git merge-tree origin/integration/2d-sim 830ce3d7 -> CLEAN
Review branch:    review/multi-2d-demo1-parity-permanent-unlock-20261212-v1
Feature edits:    NONE (read-only review)
Merge / PR:       NONE
.p0ref sha256:    9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3 (unchanged)
```

INTEGRATION DECISION: APPROVE

## 1. Executive summary

Repair 1 (`96e68cbf..830ce3d7`) cleanly resolves the single MAJOR blocker (`REV-01`) and all three MINOR findings (`REV-02`, `REV-03`, `REV-04`) from the initial review while leaving `REV-05` appropriately deferred under the single-cell F-01 fence.

- **`REV-01` verified fixed live in Chromium and across all 13 command routes:** `store.js:1037-1044` (`badgeAfterReply`) and `api.js:757` (`publishPayload`) retain the host badge across command replies for the same `sessionId` while never carrying a badge across sessions. Reproducing the original failing browser scenario (Scenario 1 Replica -> reload with `scenarioOneReplicaSessionId === null` -> `sendCropMark`, `sendHabitatMark`, `restorePendingFell`, `removePending`, plus `browser-check.mjs` Crop Tree + Advance Year after both reload and Save -> Load) now keeps `"Scenario 1 Replica"`, keeps Extend Treatment visible, and keeps the tutorial dock inactive.
- **Reverse-bug (stale replica badge) audit passed:** Moving from a reloaded and mutated Scenario 1 Replica to (a) a 2-rack Demo 1 builder stand (`practice-wood-2`, matching rack count, plus a follow-up command), (b) a 3-rack builder stand (`mixed-showcase-3`), (c) a fresh Scenario 1 starter (via Confirm Discard), and (d) a loaded ordinary Tutorial starter save immediately clears the Replica badge and sets `isScenarioOneReplica() === false`.
- **`REV-02`, `REV-03`, `REV-04` verified fixed with no regressions:** Loading saved 2-rack and 3-rack builder stands while Stage 1 is running automatically pauses Stage 1 and restores Extend Treatment (`REV-02`); cancelling the unsaved-work discard prompt on Start/Continue Scenario 1 over an unsaved Replica persists nothing and leaves the Replica in free play (`REV-03`); non-replica saves defensively strip any trailing ` [Scenario 1 Replica]` marker (`REV-04`). Permanent unlock (R1) and all tutorial/regression suites pass.
- **Fence, privacy, and copy hygiene intact:** All 20 changed files (`9986ea83..830ce3d7`, 10 touched in Repair 1) are strictly within the authorised fence, with zero `src/Core/**` changes, zero `view25d/**` changes, zero forestry math, clean `git diff --check`, no added personal names or home-directory paths, and player copy using `"racks"`.

---

## 2. Prior findings status (`REV-01`..`REV-05`)

| ID | Original severity | Status | Verification evidence |
|---|---|---|---|
| **REV-01** | MAJOR | **RESOLVED** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js:1037-1044` (`badgeAfterReply`) and `Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js:757`. Verified by `unlock-parity.test.mjs` (`REV01-01`, 20/20), live `parity-api.mjs` (141/141 across all 13 command routes after reload and Save -> Load), `browser-check.mjs` at `1920x1080` (53/53) and `1280x720` (53/53), and independent Chromium adversarial probe (`S1A`–`S1F`: post-reload `sendCropMark`, `sendHabitatMark`, `restorePendingFell`, `removePending` all keep `"Scenario 1 Replica"`, `isScenarioOneReplica() === true`, `scenarioOneWoodland === false`, Extend Treatment visible, dock inactive). Stale-badge reverse checks (`S2D`, `S3B`, `S3C`, `S3E`, `S5C`) all pass. |
| **REV-02** | MINOR | **RESOLVED** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:1265-1267,1279` (`isFreePlayBuilderStand(st)` checks `isScenarioOneReplica() || Boolean(st.recipe && st.recipe.demo1Rectangular === true)`). Server `MultiApi.Woodland.cs:325,358` marks Demo 1 rectangular stands only (never the Scenario 1 starter), and `dialogs/saves.js` remains untouched. Verified by `unlock-parity.test.mjs` (`REV02-01`), `parity-api.mjs`, and independent Chromium probe (`S4A`–`S4E`: loading saved 3-rack and 2-rack builder stands during running Stage 1 pauses Stage 1, clears `activeLessonId`, and restores Extend Treatment). |
| **REV-03** | MINOR | **RESOLVED** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:1185-1197` (`chooseScenarioOne` defers `applyScenarioOnePlan` via `ui.pendingReplay` when `needsStarter && state.hasUnsavedProgress === true`). Verified by `unlock-parity.test.mjs` (`REV03-01`) and independent Chromium probe (`S2A`–`S2D`: Start Scenario 1 over unsaved Replica opens `#woodland-confirm-box` with `activeLesson: null` and `dockActive: false`; Cancel keeps the same Replica session in free play with Extend Treatment visible; Confirm opens a fresh Tutorial starter with Stage 1 active and Extend Treatment hidden). |
| **REV-04** | MINOR | **RESOLVED** | `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Demo1Builder.cs:59-65` (`WithoutScenarioOneReplicaSaveMarker` repeatedly strips trailing ` [Scenario 1 Replica]` and falls back to `slot`) and `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Saves.cs:141-143`. No forestry math, no Core change, `MultiRoutes.cs:51` continues to omit `"label"`. Verified by code audit, Release build (0/0), and `unlock-parity.test.mjs` (`REV04-01`). |
| **REV-05** | NIT | **DEFERRED** | Authorised owner follow-up (`O-5`): `2D_Simulator_Strategic_Roadmap.md:64` column 1 left untouched to respect the F-01 single-cell fence (untouched in `96e68cbf..830ce3d7`). |

---

## 3. New findings (`RR-xx`)

### `RR-01` — **NIT** (non-blocking): Cancelled unsaved-work discard leaves `ui.pendingReplay` armed until the next session change

- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:1191` (reusing the existing Replay pattern from `runner.js:1181`)
- **Detail:** When a player chooses Start/Continue Scenario 1 over an unsaved Replica, `chooseScenarioOne()` sets `ui.pendingReplay` before `createStarterQuietly()` triggers the discard prompt. Clicking `#woodland-confirm-cancel` in `dialogs/woodland.js` closes the dialog without clearing `ui.pendingReplay`; instead `completePendingReplay()` clears it on the next session change (`runner.js:1211`). Any non-starter or non-Year-0 session change clears `ui.pendingReplay` harmlessly without starting a lesson. Only in the narrow sequence *Start Scenario 1 over unsaved Replica -> Cancel -> immediately load a saved Year-0 Tutorial starter* would `scenarioOneReplayReady()` evaluate true and start the deferred Scenario 1 stage on the loaded Year-0 starter. Inherited from pre-existing Replay behaviour and harmless in practice; noted as a NIT for future cleanup if desired.

No **BLOCKER**, **MAJOR**, or **MINOR** new findings were identified.

---

## 4. Fence, privacy, and copy audit (`9986ea83..830ce3d7`)

- **Total changed files (`9986ea83..830ce3d7`):** 20 files — 20/20 strictly within the authorised fence.
- **Repair 1 delta (`96e68cbf..830ce3d7`):** 10 files:
  - `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Demo1Builder.cs`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Saves.cs`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js`
  - `Tools/MultiRackSitkaP1Lab/tests/woodland-builder-parity-unlock/browser-check.mjs`
  - `Tools/MultiRackSitkaP1Lab/tests/woodland-builder-parity-unlock/parity-api.mjs`
  - `Tools/MultiRackSitkaP1Lab/tests/woodland-builder-parity-unlock/unlock-parity.test.mjs`
  - `Docs/Handoffs/MultiRack-Simulation-20261212/woodland-builder-parity-unlock/BUILD-HANDOFF.md`
  - `Docs/Handoffs/MultiRack-Simulation-20261212/woodland-builder-parity-unlock/routing-ledger.jsonl`
- **Forbidden paths (`view25d/**`, `src/Core/**`, `assets/**`, `wwwroot/**`, `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/`):** 0 files touched.
- **Forestry math check:** Zero forestry math in Repair 1 C# or JS diffs.
- **Whitespace / formatting (`git diff --check 9986ea83..830ce3d7`):** Clean (0 issues).
- **Privacy & player-copy scan (`96e68cbf..830ce3d7`):** 0 added personal names or host home-directory paths; 0 added `"lane"`/`"area"` strings in player-facing UI copy.
- **`.p0ref/SitkaLab.Core.dll` SHA-256:** `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (verified before and after all tests; unchanged).

---

## 5. Verification reproduced (exact commands and counts)

Environment: `/usr/bin/dotnet` SDK `8.0.133` (via `global.json`), `NODE_OPTIONS=--no-warnings`, `python3 -I -B`, `/usr/bin/chromium` headless with `--disable-gpu` + ANGLE SwiftShader WebGL2. All simulator commands run from `Tools/MultiRackSitkaP1Lab` against detached feature HEAD `830ce3d707d4d04dc5f159dc67a008045eefcf81`.

| # | Command | Result & exact counts |
|---|---|---|
| 1 | `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — 0 Warning(s), 0 Error(s) |
| 2 | `node build/2d-gate/module-graph.mjs` | **PASS** — 44 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| 3a | `node tests/woodland-builder-parity-unlock/unlock-parity.test.mjs` | **PASS** — 20 passed, 0 failed |
| 3b | `DOTNET=/usr/bin/dotnet node tests/woodland-builder-parity-unlock/parity-api.mjs` | **PASS** — 141 passed, 0 failed |
| 3c | `node tests/demo1-builder/demo1-builder.test.mjs` | **PASS** — 47 passed, 0 failed |
| 3d | `DOTNET=/usr/bin/dotnet node tests/demo1-builder/demo1-api-contract.mjs` | **PASS** — 72 passed, 0 failed |
| 3e | `DOTNET=/usr/bin/dotnet node tests/extend-treatment/extend-treatment-api.mjs` | **PASS** — 70 passed, 0 failed |
| 3f | `node tests/extend-treatment/test-extend-preview-rings.mjs` | **PASS** — 17 assertions |
| 3g | `node tests/tutorial-s1-50yr/stages.test.mjs` | **PASS** — 21 assertion groups |
| 3h | `node tests/tutorial-planting/chapter2.test.mjs` | **PASS** — 52 assertions |
| 3i | `node tests/tutorial-ch3/chapter3.test.mjs` | **PASS** — 19 assertion groups |
| 3j | `node tests/stage1-playtest-polish/stage1-polish.test.mjs` | **PASS** — 11 passed, 0 failed |
| 3k | `node tests/playtest-ch1-ch2-fixes/fixes.test.mjs` | **PASS** — static contracts (2.1–2.6) |
| 3l | `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | **PASS** — 52 passed, 0 failed |
| 3m | `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | **PASS** — 18 passed, 0 failed |
| 3n | `node tests/candidate-cycling/candidate-cycling.test.mjs` | **PASS** — 76 passed, 0 failed |
| 3o | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS** — 145 checks, 0 failed |
| 4a | `DOTNET=/usr/bin/dotnet BROWSER=/usr/bin/chromium timeout 1500 node tests/woodland-builder-parity-unlock/browser-check.mjs <scratch> 1920x1080` | **PASS** — 53 passed, 0 failed (0 menu flashes, 0 console/CSP errors, 0 HTTP 404/5xx, 0 horizontal scroll) |
| 4b | `DOTNET=/usr/bin/dotnet BROWSER=/usr/bin/chromium timeout 1500 node tests/woodland-builder-parity-unlock/browser-check.mjs <scratch> 1280x720` | **PASS** — 53 passed, 0 failed (0 menu flashes, 0 console/CSP errors, 0 HTTP 404/5xx, 0 horizontal scroll) |
| 5 | `git diff --check 9986ea83..830ce3d7`; `git diff --name-only 9986ea83..830ce3d7`; `git merge-tree --write-tree origin/integration/2d-sim 830ce3d7`; `sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll`; privacy/copy regex scan | **PASS** — diff clean; 20/20 files in fence; merge-tree clean; `.p0ref` sha256 unchanged; 0 privacy/copy hits |
| 6 | Independent reviewer live Chromium adversarial probe (`1280x720`, built Release `sitkap1-ui.dll`, scratch server, zero repo edits): `REV-01` post-reload multi-command check (`S1A`–`S1F`), `REV-03` discard cancel & confirm (`S2A`–`S2E`), reverse stale-badge transitions to 2-rack & 3-rack builder stands (`S3A`–`S3F`), `REV-02` loading 3-rack & 2-rack builder saves during Stage 1 (`S4A`–`S4E`), reverse stale-badge load of ordinary Tutorial starter save over Replica (`S5A`–`S5C`), console errors (`S6B`) | **PASS** — 26/26 browser assertions passed, 0 console errors/exceptions (1 harness-side raw `fetch` without CSRF `Origin` header received HTTP 403 as expected from server origin guard) |

**Skipped (per brief, not run):** `Core.Tests`, `Phase1Save.Tests`, `Demo1Rectangular.Tests`, `selftest.sh`, full `2d-gate.sh`, `view25d` slice runner, `edge-extend-treatment.mjs`, Unity, Blender.
