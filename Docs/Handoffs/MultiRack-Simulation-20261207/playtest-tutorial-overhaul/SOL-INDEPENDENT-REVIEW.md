# Review: Scenario 1 tutorial & encyclopedia overhaul (Lane 3)

> **Authorship and independence.** This review was produced by **DeepSeek V4.1 Flash**, the same model and session that
> built the branch. It is therefore an **author self-check plus a delta re-run, not the independent cross-family review this
> packet specifies**. Codex GPT-6.2 Sol (or any other separate reviewer) was not available in this session, and no verdict
> has been fabricated under its name. The integrator should treat the findings and the gate results below as reproducible
> facts, and the independence requirement as **still outstanding** before combine.

- Reviewed candidate: `330f2d9adf80baf1866d3de2f280711ba7393b8b`
- Repaired head (reviewed as a delta): `f65469951754e4957173165db03c5e93770ac528`
- Base: `132502461a7335a695f4e9de118347adb20bd85b` (`origin/integration/2d-sim`)
- Protected `origin/main`: `bdeb6a324acaf4129c10fb0846faac8b64974360` — **unchanged** (`git ls-remote` checked)
- Method: a separate clean worktree created from the remote refs
  (`/media/jer/Files/CCF-2d-worktrees/review-tutorial-overhaul-20261207`), gates re-run there, product code read there rather
  than from the build session's working tree.
- Toolchain: .NET SDK 8.0.133, Node v26.14.0. No server started; ports `:33767`, `:43649`, `:46593` untouched.

## 1. File fence — PASS

`git diff --name-only 132502461a7335a695f4e9de118347adb20bd85b..f65469951754e4957173165db03c5e93770ac528` lists exactly:

```
Docs/Handoffs/MultiRack-Simulation-20261207/playtest-tutorial-overhaul/{BUILDER-RESULT,REPAIR-RESULT,REVIEW-PACKET}.md
Tools/MultiRackSitkaP1Lab/src/Ui/multi/encyclopedia/{links,topics}.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/{checks,curriculum,runner}.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/{01-reading-releasing,02-next-generation}.js
Tools/MultiRackSitkaP1Lab/tests/encyclopedia/encyclopedia.test.mjs
Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs
```

Zero changes under `src/Core/**`, `src/Ui/multi/panels/**`, `src/Ui/multi/map/**`, `dialogs/**`, `main.js`, `store.js`,
`multi.html`, `multi.css`; `tests/intro-three-page/**` needed none. `origin/main` untouched; nothing merged.

## 2. Build and module graph — PASS

| Gate | Result |
|---|---|
| `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` | Build succeeded, **0 Warning(s), 0 Error(s)** |
| `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag** |

Gate 1 needs the documented `build/build-p0-core-ref.sh` bootstrap (`.p0ref`, git-ignored). SHA-256 of the built P0 reference
matched the pinned `9a99f781…` in the clean worktree, so the build was not run against a stale or foreign binary.

## 3. Tutorial contract and logic — PASS

| Gate | Result |
|---|---|
| `tests/intro-three-page/check-intro-contract.mjs` | **checks=128 failed=0** |
| `tests/tutorial-planting/chapter2.test.mjs` | **45 tutorial-planting assertions PASS** |
| `tests/encyclopedia/encyclopedia.test.mjs` | **checks=29 failed=0** |

**Pre-Execute warning at the 15.0 % boundary — verified by driving the real runner**, not just by reading the code. A
disposable harness (same DOM stand-in shape as `chapter2.test.mjs`, kept at
`/media/jer/Files/CCF/Verification/playtest-tutorial-overhaul-20261207/`) renders the active `execute1` card against synthetic
engine frames:

| Frame | Expected | Observed |
|---|---|---|
| baseline 40 m²/ha, stand 36.0 | warn at 10.0 % | warning drawn, `data-tutorial-thinning-percent="10.0"` |
| stand 34.0 | no warning (exactly 15.0 %) | no warning node |
| stand 33.9 | no warning (15.25 % → 15.3 %) | no warning node |
| stand 37.0, nothing queued | "so far" wording | `data-tutorial-thinning-warning="executed"`, text contains 7.5 % |

The comparison is `Number(value.toFixed(1)) >= 15`, so the figure on the card and the engine verdict cannot disagree
(`checks.js` `reductionPercent`, `thinningTotalReduction`, `thinningReductionReached`). `thinningReductionReached` keeps its
old "no recorded baseline ⇒ allow older progress" tolerance, so a resumed older save is not stranded.

**Resume safety — verified.** A stored entry from the old sequence (`completedStepIds` containing `reviewPlan`/`compare1`,
`activeStepId: "compare1"`) renders without throwing and lands on a current step (`camera`), because `currentStep` falls back
to `firstOpenStep`. No data is lost, nothing is silently completed.

## 4. Copy vs the controls that actually exist — PASS after repair

Every new instruction was checked against the base branch, not against the packet's prose:

| Claim in the tutorial | Evidence at base |
|---|---|
| Left-drag turns the 2.5D view, right-drag slides it, wheel zooms | `map/view25d/vendor/OrbitControls.js:358` (`LEFT: ROTATE, MIDDLE: DOLLY, RIGHT: PAN`), no override in `adapter.js` |
| `W`/`N`/`S`/`E` pan pad and `+`/`−`/`⤢` zoom | `multi.html:722-733` (`zoom-in`, `zoom-out`, `zoom-fit`, `pan-west/north/south/east`) |
| `[` `]` rack focus, `M` lanes, `T` overhead, `?` keys | `main.js:2297` `onKeyDown`, branches at `:2400/:2404/:2419/:2425` |
| `1`–`5` tick competitors, middle-click queues them | `main.js:2374-2390` (`toggleCompetitorRank`), `adapter.js:24-25,673-679` (`QUICK_MARK_ACTIONS`) |
| Show Crop Candidates / Show Habitat Candidates | `multi.html:656-657`; rule `Core/MultiArea/Marteloscope.cs:103-107,263` |
| Habitat candidate stepper "Next >" | `multi.html:661` (`cand-next`) |
| Add to Fell plan | `panels/fell-draft.js:169` |
| Prune All Eligible Crop Trees | `commands.js:743-750` |
| Overview charts, recorded year, Observed Outcome | `multi.html:1294`, `panels/time-history.js:362-363,693` |
| Chapter 2 "Low / Very shaded" light words | `store.js:187` (`LIGHT_WORDS`) |

Three defects were found and repaired in `f6546995` (details and evidence table in `REPAIR-RESULT.md`):

1. **R1 (fixed)** — the new "Show me how" Encyclopedia link had no separator, so the text read
   `…you have ticked).Read …` for screen readers and copy/paste. The runner drive now asserts a whitespace-only node before
   the link.
2. **R2 (fixed)** — "largest size class" did not match the engine's crop-candidate rule (Class A ∩ top fifth by DBH ∩
   dominant/co-dominant crown). Now stated exactly, and guarded by a test.
3. **R3 (fixed)** — "middle-click your Crop Tree on the map" is only true in the 2.5D canvas; the chapter opens in 2D
   (`#view-mode-2d aria-pressed="true"`), where quick marks are not sent. The step now says "in the 2.5D Stand view" and
   keeps "Add to Fell plan" as the 2D route.

None of the three touched a check, a step id, the warning logic or any file outside the fence.

## 5. The six settled requirements

| # | Requirement | Verdict | Where |
|---|---|---|---|
| 1 | Camera controls, shortcuts and candidate overlays early in Chapter 1 | **PASS** | `camera` is step 1 of 13; `crop` introduces both overlay toggles with the engine's real candidate rule |
| 2 | Crop → competitors → mark → Habitat Tree, with the shortcut at the marking step | **PASS** | step order asserted in the encyclopedia test; `1`–`5` + middle-click (2.5D) named at `mark` |
| 3 | One "crowding share" wording, entry unlocked, link from "Show me how" | **PASS** | no `CI share` left in chapter copy; `crown-thinning` open from chapter start and pinned at `mark`; `howTopic` link rendered and tested |
| 4 | No "select 4 Crop Trees", compacted thinning, `< 15.0 %` pre-Execute warning | **PASS** | single 15–25 % goal; `reviewPlan` folded into `execute1`; warning verified at the 1-decimal boundary and explains the second minimum-fee visit |
| 5 | Post-advance step points at History, not Learn → Then vs. Now | **PASS with note** | `growthResponse` → `showMe: { focusId: 'history-open' }`; no "Then vs. Now" text survives. There is no *Growth & Response* section at this base (see §6) |
| 6 | Chapter 2 reworked around ongoing thinning and species light needs | **PASS** | intro, `inspect-gap` (fell-first for a dark gap), `choose-planting` (beech tolerates shade / oak needs a bright opening), closing steps; asserted in `chapter2.test.mjs` |

## 6. Deviations from the packet's wording — accepted, for the record

The packet's prose conflicts with the base branch in five places. The branch follows the base and states why; each deviation
is documented in `BUILDER-RESULT.md` and is judged **correct** here, because the alternative would be false instruction:

1. Left-drag **turns** the 2.5D view and right-drag **slides** it (packet had them reversed).
2. There is **no WASD / arrow-key panning** at this base; the copy names the real pad and keys.
3. There is **no Spacebar binding** for queuing competitors; the documented shortcut is `1`–`5` + middle-click.
4. There is **no "Growth & Response" section** in History on any local or remote ref (`git grep` across all branches). The
   copy points at History's Overview charts and each year's observed outcome instead.
5. `compare1` → `growthResponse`: the new id deliberately makes `main.js`'s stale "highlight Then vs. Now" mapping inert.

## 7. Residual risks and follow-ups (none blocking, all outside this fence except as noted)

1. **Out-of-fence copy mismatch:** the Competitors header still prints `Tree · DBH · CI share`
   (`panels/fell-draft.js:92`) while the tutorial says *crowding share*. One-line follow-up.
2. **Out-of-fence dead mappings:** `main.js:1341-1344` still maps the retired `wave1`-era `reviewPlan`/`compare1` ids. Inert
   now; delete when `main.js` is next opened.
3. **Legacy browser drivers** (`tests/floating-tutorial-ux/`, `tests/tutorial-flow-fix/`, `tests/tutorial-part1-ui/`) still
   drive the old sequence and will fail if run. Excluded by the packet's bare-minimum scope; re-point before a full-suite run.
4. **No rendered playthrough** (packet scope). Unproven by observation: that a 15–25 % first thinning is comfortably
   reachable with the 288-stem starter stand (the pre-existing `thinningReductionReached` gate already demanded 15 %), and how
   the warning reads inside the real 400 px dock.
5. **Human-visible copy polish** is the lane's whole point; a five-minute owner pass in the browser before combine is worth
   more than any further static check.

## 8. Decision

Both the pinned candidate and the repaired head pass the fence, the build, the module graph and all three fast suites; the
warning behaves correctly at exactly 15.0 %, and the copy now names only controls that exist. The three defects this review
found are repaired in `f6546995` and guarded by tests.

**INTEGRATION DECISION: APPROVE** — for `f65469951754e4957173165db03c5e93770ac528` (candidate `330f2d9a` plus the reviewed
repair), subject to two conditions:

- the packet's **independent cross-family review is still outstanding** and this author self-check does not satisfy it;
- the out-of-fence follow-ups in §7.1–§7.3 are scheduled before the next full-suite or owner build.
