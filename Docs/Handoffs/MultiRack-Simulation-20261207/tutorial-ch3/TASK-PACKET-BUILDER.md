# TASK PACKET — Tutorial Chapter 3: Timber, Costs & Woodland Habitat

**Lane:** `tutorial-ch3`
**Task id:** `multi-2d-tutorial-ch3-timber-habitat-v1`
**Decision id:** `tch3-20261207-d1`
**Issued:** 2026-12-07 (coordinator: DeepSeek V4.1 Flash, coordination-only)
**Builder route:** Claude Opus 5.5, effort `medium`
**Reviewer route:** Codex GPT-6.2 Sol, effort `medium` (fresh thread, read-only)

---

## 1. Objective

Author the Chapter 3 lesson card, register it in the curriculum, and add an automated contract test suite, exactly within the fence in §3. Then push the feature branch and a docs-only review branch to `origin` and **stop before merge** for the single-integrator combine.

Chapter 3 teaches the business and ecological trade-offs of continuous cover forestry:

- Money ON: contractor fees versus landowner hours;
- the three felling destinations (Sell & Extract / Keep for Own Use / Leave as Deadwood);
- retaining habitat and deadwood while still paying for the contractor visit.

## 2. Base, branch and workspace

| Item | Value |
|---|---|
| Repository | `https://github.com/jermur788/CCF` |
| Base | `origin/integration/2d-sim` @ `1260a798008998fe7b6309b0f446e905d0850f62` |
| Feature branch | `feat/multi-2d-tutorial-ch3-timber-habitat-v1` |
| Feature worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-TutorialCh3-20261207` |
| Review branch (docs-only) | `review/multi-2d-tutorial-ch3-timber-habitat-v1` |
| Protected | `origin/main` @ `bdeb6a324acaf4129c10fb0846faac8b64974360` — do not touch, do not merge |

The feature worktree already exists at the exact base, on the feature branch, clean, with the pinned `.p0ref` staged. Do not create another worktree, do not rebase, do not push to `integration/2d-sim` or `main`.

## 3. File fence — strict

**Allowed to write (only these):**

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/03-timber-habitat.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js`
- `Tools/MultiRackSitkaP1Lab/tests/tutorial-ch3/**` (new)
- `Docs/Handoffs/MultiRack-Simulation-20261207/tutorial-ch3/**`

**Forbidden:** `src/Core/**`; `src/Ui/multi/panels/**`, `map/**`, `modes/**`, `store.js`, `main.js`, `multi.html`, `multi.css`, `tutorial/checks.js`, `tutorial/runner.js`; any `src/Ui/*.cs` / `*.csproj`; `Assets/**`, `Packages/**`, `ProjectSettings/**`; `.p0ref/**`; `specs/**`.

If a requirement below cannot be met inside that fence, **stop and report** rather than editing outside it.

## 4. Two owner decisions already taken (do not re-litigate)

- **D1 — steps 1–3 are read steps.** `checks.js` is outside the fence and no existing check reads the active lens, a Fell order's destination, or a Habitat Tree. So steps 1, 2 and 3 are `kind: 'read'` with **no** `check`; they advance with the existing Continue button, exactly like Chapter 1's `habitat` and `trees` steps. Steps 4–6 carry real engine-backed checks. §4 item 4 of the dispatch is therefore met for quote/approval/execution/year/history and **explicitly not met** for lens/destination/habitat; say so in the handoff.
- **D2 — Chapter 3 declares a starter.** It reuses **Chapter 1's exact starter recipe** so the chapter is independently startable with Money ON, €12,000 opening cash and 40 landowner hours. Accept that starting Chapter 3 replaces the current woodland (the runner already shows its discard confirmation).

## 5. Lesson module — required content

File: `src/Ui/multi/tutorial/lessons/03-timber-habitat.js`. Data only, **imports nothing** (same rule as the other lesson modules). Keep `lessonId: '03-timber-habitat'`, `schemaVersion: 1`, `availability: 'available'`.

The file name must stay `03-timber-habitat.js`: the UI server serves tutorial modules from an explicit route table, so a new filename would 404.

**Starter** (copy Chapter 1's values verbatim, `economyEnabled: true`):

```
{ widthM: 40, lengthM: 40, laneCount: 2, startAgeYears: 25, stemsPerHa: 1800, seed: 20261130,
  speciesMix: 'PureSitka', oakPercent: 0, beechPercent: 0, economyEnabled: true,
  siteMoisture: 'NeutralLegacy', jayAcornDispersal: false, stormModel: 0, standingDeadwood: false }
```

**Lens bar.** Chapter 3 must make the Harvesting and Habitat lenses visible; Chapter 2 limits to `['woodland','trees','regeneration']`. Declare `lenses` including at least `woodland`, `trees`, `harvesting`, `habitat`. Keeping `regeneration` visible too is preferred (continuity from Chapter 2); state your choice in the handoff. Do **not** declare `simplify`.

**Chapter 3 completion.** Set `chapterLabel: 'Chapter 3'` and a `completion` block whose `nextLessonId` is `null`-ish only if the codebase supports it — otherwise omit `completion` (Chapter 4 is still an outline). Do not edit Chapter 2 to add a forward link (out of fence).

**Steps — six, in this order.** For each: unique `id`, `kind`, `prompt` (top bar, ≤ 55 chars), `note` (the Forester's Field Note / card body), `how` ("Show me how"), `why` ("Why does this matter?"), plus `showMe` where a control can be pointed at.

1. `stand-economics` — **read**. Prompt: `Inspect your starting budget and available hours.` Headline (optional `title`): `The Economics of Continuous Cover`. Copy covers: continuous cover forestry earns periodic income while keeping growing capital on site; read the top bar for cash, landowner hours and stand density before planning; €12,000 opening cash and 40 landowner hours are the engine's defaults; felling large timber needs specialist contractors, and every felling Work Plan carries the contractor's **€2,500 minimum job floor**. `showMe` should point at the Work Plan pane (`{ pane: 'plan' }`).
2. `three-destinations` — **read**. Prompt: `Select a competitor and inspect its destination.` Headline: `Three Ways to Use Felled Timber`. Copy: not every felled stem leaves on a lorry. Use the **real on-screen labels**: `Sell & Extract` (sawlog/pulp revenue at the price book, extraction included in the contractor job), `Keep for Own Use` (engine-graded retained timber, non-cash, no haulage), `Leave as Deadwood` (no revenue, no retained timber, one fallen-deadwood record; the Tree panel and Work Plan also say "Leave as fallen deadwood"). Important engine facts to teach honestly: **every destination is felled by the same grouped contractor job at the same stage rate and the same €2,500 floor — felling is never free**, and no habitat score is modelled for a felled stem. `showMe` should point at the Tree pane (`{ pane: 'tree' }`).
3. `habitat-and-deadwood` — **read**. Prompt: `Switch to Habitat and identify an ecological stem.` Headline: `Ecological Value & Standing Snags`. Copy: deadwood supports insects, fungi and nesting birds; a Habitat Tree is permanently exempt from commercial felling and pruning and cannot also be a Crop Tree; competitors are not thinned around it. Range of options: designate a poor-form stem as a Habitat Tree, or set a small competitor to `Leave as Deadwood`. Do not claim the sim scores biodiversity — it does not. `showMe`: `{ lens: 'habitat' }`.
4. `propose-release` — **action**. Prompt: `Mark a thinning that covers contractor costs.` Headline: `Balancing Timber Income & Contractor Fees`. Copy: a few stems will not clear the €2,500 floor and lose money; group 3–5 Crop Trees with 1–2 direct crown competitors each and keep the commercial volume on `Sell & Extract` so the visit pays for itself. Check: `{ all: [woodlandIsStarter, { id: 'cropTreeCountAtLeast', params: { min: 3 } }, { id: 'pendingFellPresent' }] }`. `why` may discuss net cash, but the **check does not gate on net cash** (no such check exists) — say so in the handoff. Give it an `id` you then use as the next step's `baselineFrom`.
5. `review-quote` — **action**. Prompt: `Review the financial quote and approve the plan.` Headline: `Checking Income, Costs & Basal Area`. Copy: open the Work Plan, read stems, timber volume, contractor fee, estimated income, net cash and the basal-area reduction; keep the reduction inside the 15–20% band this chapter teaches (state clearly it is teaching guidance, not an engine rule); then Approve. Check: `{ all: [woodlandIsStarter, { id: 'quoteShown' }, { id: 'planApproved' }] }`.
6. `execute-and-review` — **action**. Prompt: `Execute, advance to the review year, open History.` Headline: `Financial Settlement & Stand Response`. Copy: Execute in the Work Plan, advance to the review year, then open History to read the financial ledger and stand summary. Check: `{ all: [woodlandIsStarter, { id: 'fellExecutedSinceBaseline' }, { id: 'yearReachedReviewTarget' }, { id: 'historyOpened' }] }` with `baselineFrom` = the step-4 id. Optional `progress: { kind: 'planExecution', params: { minimum: 15 } }`.

**Check IDs available (already defined in `checks.js` — use only these):** `woodlandIsStarter`, `cropTreeCountAtLeast`, `pendingFellPresent`, `quoteShown`, `planApproved`, `fellExecutedSinceBaseline`, `workPlanEmpty`, `yearReachedReviewTarget`, `historyOpened`, `thinningReductionReached`, `cropTreesMarkedAndReleased`.

**Copy rules** (enforced by the test suite): no `SPEC-`, `TUT-`, `§`, no URLs, no internal jargon; British spelling as used elsewhere in the tutorial; a learner-maintainable, explanatory voice matching Chapters 1–2; never invent ecological or forestry facts and never claim the engine models something it does not.

## 6. Curriculum registration

`curriculum.js` already imports `LESSON as LESSON_03` and already lists it in `LESSONS` after Chapter 2. There is **no** `status: 'planned'` attribute anywhere in this codebase — startability is `lesson.availability === 'available'` plus a non-empty `steps` array. So registration is completed by the lesson module itself.

Therefore: if no functional curriculum change is needed, make only the minimal truthful edit (refresh the now-stale comment/import note) and **report in the handoff that §3's `status: 'planned'` field does not exist**. Do not invent a parallel status system, do not reorder `LESSONS`, do not touch chapters 01/02/04.

## 7. Test suite

New: `tests/tutorial-ch3/chapter3.test.mjs`, plain Node, no packages, modelled on `tests/tutorial-planting/chapter2.test.mjs` (read it first — it is the house style). It must verify:

1. **Lesson card contract** — lesson id `03-timber-habitat`, schemaVersion 1, `availability: 'available'`, title, non-empty `blurb` and `intro`, exactly six steps with the agreed ids in order, every step's `kind` in `{read, action}`.
2. **Prompts** — every step has a non-empty `prompt` of **≤ 55 characters**.
3. **Copy** — every step has non-empty `note`, `how` and `why`; no `SPEC-`/`TUT-`/`§`/URLs; no claim of a modelled biodiversity score.
4. **Engine checks** — evaluate the real step-4/5/6 check specs through `evaluateCheck` against synthetic engine snapshots (the `chapter2.test.mjs` `viewOf`/`snapshotOf` helpers are the pattern): `quoteShown` false when `economyEnabled` is false and true with an active quote; `planApproved`; `fellExecutedSinceBaseline` only after the work revision moves past the baseline with a recorded fell; `yearReachedReviewTarget` against a captured `reviewTargetYear`; `historyOpened`. Also assert `isCheckable(step.check)` is true for every step that has one, and that steps 1–3 have **no** check.
5. **Registration** — `lessonById('03-timber-habitat')` resolves to the module, `isStartable` is true, `LESSONS` contains it exactly once and immediately after Chapter 2, `curriculum.js` imports `./lessons/03-timber-habitat.js`, and `lenses` includes `harvesting` and `habitat`.

Do not weaken existing suites. Do not add dependencies.

## 8. Verification gates (run all; report exact output)

Environment note, verified by the coordinator on this machine: the WSL `node` is a symlink to Windows `node.exe`, and Node 26 fails on a UNC cwd (`ERR_INVALID_PACKAGE_CONFIG`). Run the Node gates from the **drive-mapped path** (already mapped as `Z:`):

```
# once per shell
cmd /c "net use Z: \\wsl.localhost\Ubuntu /persistent:no"
cd Z:\home\jer\Development\CCF-HP-Worktrees\CCF-Multi-2D-TutorialCh3-20261207\Tools\MultiRackSitkaP1Lab
node tests/tutorial-ch3/chapter3.test.mjs
```

Use the pinned SDK for the build (only `~/.dotnet/dotnet` has 8.0.133; `/usr/bin/dotnet` is 10.x and `global.json` rejects it):

```
wsl.exe -d Ubuntu -- bash -lc 'cd ~/Development/CCF-HP-Worktrees/CCF-Multi-2D-TutorialCh3-20261207/Tools/MultiRackSitkaP1Lab && ~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release'
```

Gates:

1. `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` → **0 warnings, 0 errors**
2. `node build/2d-gate/module-graph.mjs` → **PASS**, acyclic, 1 script tag (39 modules — you add no module)
3. `node tests/intro-three-page/check-intro-contract.mjs` → PASS, **128 / 0**
4. `node tests/tutorial-planting/chapter2.test.mjs` → PASS (52 assertions)
5. `node tests/tutorial-ch3/chapter3.test.mjs` → PASS (new)
6. `node tests/encyclopedia/encyclopedia.test.mjs` → PASS, **29 / 0**
7. `node tests/theme/theme.test.mjs` → PASS, **27 / 0**
8. `git diff --check` clean; `.p0ref/SitkaLab.Core.dll` sha256 still `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`; `git status` shows only fence-legal paths; `origin/main` untouched.

Skip browser screenshot matrices, legacy Edge suites, `Core.Tests`, `selftest.sh` and Unity — out of scope for this lane. Do not touch protected ports `:33767`, `:43649`, `:46593`.

Baseline already verified green at the untouched base by the coordinator (build 0W/0E; module-graph PASS 39; intro 128/0; chapter2 52 PASS; encyclopedia 29/0; theme 27/0). Any red gate is yours.

## 9. Deliverables

1. The three fence-legal source/test changes above, committed on `feat/multi-2d-tutorial-ch3-timber-habitat-v1`.
2. `Docs/Handoffs/MultiRack-Simulation-20261207/tutorial-ch3/IMPLEMENTATION-HANDOFF.md` with: what changed and why, the exact gate commands and their real output, the two owner decisions as applied, every honest gap (steps 1–3 unverified by engine check; net cash not gated; §3 `status: 'planned'` does not exist), and "what remains unverified" (no browser run, no rendered playthrough).
3. Push `feat/...` to `origin`. **Stop there — do not merge.**

## 10. Stop conditions

Stop and report instead of proceeding if: the base SHA differs; the worktree is dirty at start in a way you did not cause; a gate fails and the fix would need a file outside the fence; or you would have to claim a check that does not exist.

## 11. Reporting back

End your run with: branch, HEAD SHA, the exact gate results, files changed, and anything you could not verify. The coordinator will reconcile, then dispatch an independent reviewer.
