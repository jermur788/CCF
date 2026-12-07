# Builder result: Scenario 1 tutorial & encyclopedia overhaul (Lane 3, `playtest-tutorial-overhaul-20261207`)

- Branch: `feat/multi-2d-playtest-tutorial-overhaul-v1`, cut from `origin/integration/2d-sim` at
  `132502461a7335a695f4e9de118347adb20bd85b` (latest green at the time of the lane).
- Protected `origin/main` (`bdeb6a324acaf4129c10fb0846faac8b64974360`) untouched; no merge, no PR, nothing rebased.
- Review branch (docs-only): `review/multi-2d-playtest-tutorial-overhaul-v1` — carries this folder, nothing else.
- Evidence: `/media/jer/Files/CCF/Verification/playtest-tutorial-overhaul-20261207/` (gate logs, `runner-smoke-ch1.mjs`).
- File fence respected: every change is under `src/Ui/multi/tutorial/**`, `src/Ui/multi/encyclopedia/**`,
  `tests/intro-three-page/**`, `tests/tutorial-planting/**`, `tests/encyclopedia/**` and this handoff folder.
  `src/Core/**`, `map/**`, `panels/**`, `dialogs/**`, `multi.html`, `multi.css`, `main.js`, `store.js`, `Assets/**`,
  `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `.p0ref` and the frozen anchors were not modified.
- Routing note: this session ran on DeepSeek V4.1 Flash with no access to Claude Opus 5.5 or Codex GPT-6.2 Sol. The packet's
  coordinator built the lane and the independent reviewer step could **not** be run, so the Codex verdict is
  **outstanding** and this branch is **not** to be read as independently reviewed. See `REVIEW-PACKET.md`.

## What changed

### 1. Chapter 1 now opens with the camera, and the candidate overlays arrive just before the first Crop Tree

- New first step `camera` (read): the 2D map's pan pad (`W`, `N`, `S`, `E`), `+` / `−` / `⤢`, the 2.5D Stand drag
  directions (left button turns, right button slides), the scroll wheel, and the real keys `[` `]` (rack focus), `M`
  (single/adjacent racks), `T` (angled/overhead), `?` (shortcut list).
- The `crop` step now introduces **Overlays → Show Crop Candidates** and **Show Habitat Candidates** immediately before the
  first Crop Tree is chosen, and says why each shortlist stands out: straight, vigorous stems in the largest size class with
  full dominant crowns for Crop Trees; forks, heavy branching or coarse stems for Habitat Trees.
- Lens and camera copy stays honest: the chapter still restricts lenses to Woodland and Trees, so the step names `[` `]`,
  `M`, `T` and `?` rather than the `1`–`5` lens keys, which the chapter blocks.

### 2. Crop → competitors → first release → Habitat Tree

New order: `camera`, `observe`, `trees`, `crop`, `competitors`, `mark`, `habitat`, `wave1`, `execute1`, `advance1`,
`historyOpen`, `growthResponse`, `historyFinale`. The competitors are now read **and** marked while the first Crop Tree is
still selected, and the Habitat Tree is designated afterwards.

The `mark` step names the shortcuts that actually exist at this base: **`1`–`5` tick/un-tick the numbered competitors**, and
**middle-click the Crop Tree** queues the ticked ones (the same action as *Add to Fell plan*).

> Deviation from the packet, deliberate: the note asked for "Spacebar" to add ticked competitors. There is no spacebar
> binding at this base (`store.js` `SHORTCUTS`: "With a Crop Tree selected, 1–5 choose competitors. Middle-click the Crop
> Tree to queue those you ticked."). The copy names the middle-click so the instruction is true. If a spacebar binding is
> wanted, it belongs in `main.js` (outside this fence).

### 3. One crowding wording, and an Encyclopedia link inside "Show me how"

- Every `"CI share"` reference in the chapter copy is now **`crowding share`**; the Crown Thinning topic uses the same
  term in its practical reading and in its keywords, so the phrase also finds the page in search.
- The crowding/competition page (`crown-thinning`) is open from the start of Chapter 1 and is now also named explicitly in
  `GUIDED_UNLOCKS` at the `mark` step. That step carries `howTopic: 'crown-thinning'`, and `runner.js` renders a second deep
  link **inside the "Show me how" text** (same `data-encyclopedia-topic` deep link as "Why does this matter?", so the step's
  own reason is still quoted once on top of the page).

> Known inconsistency outside the fence: the Competitors list header still reads `Tree · DBH · CI share`
> (`src/Ui/multi/panels/fell-draft.js:92`). The tutorial says "crowding share" while that header says "CI share". One-line
> follow-up for the integrator: rename the header string.

### 4. Compaction and the pre-Execute warning

- The confusing "mark 4–6 Crop Trees" instruction is gone. `wave1` now teaches the single goal: **release Crop Trees until
  the woodland's basal-area reduction reaches at least 15%, aiming for 15–25%**, across both racks. Its live counters (Crop
  Trees marked, trees chosen to fell) remain, because they are engine counts the player can see.
- `reviewPlan` and `execute1` are merged into one `execute1` step: review the plan and quote, prune in the same plan, approve
  and execute. That is one thinning goal instead of three fragments, and one fewer click-through.
- New pre-Execute warning beside the thinning step (`runner.js` `renderThinningWarning`), shown whenever the draft or approved
  plan would leave the woodland **under 15.0%**. It states the current figure to one decimal, the 15.0% target, and that
  executing early and returning later means a **second harvest visit, each carrying the contractor's minimum fee** (the fee
  sentence is only used while Money is on). It is guidance only: it never blocks Approve/Execute and never changes the check.
- Comparison is exact at one decimal, so the figure on screen and the verdict always agree: `checks.js`
  `reductionPercent()` rounds the engine reduction to 1 dp and `thinningReductionReached` now uses it, so a reading of
  `15.0%` completes the step and `14.9%` does not. `thinningTotalReduction()` measures the whole plan from the step's own
  baseline (executed + planned), which is the figure the warning shows.
- Verified in a disposable runner drive (5 assertions, evidence folder): 10.0% → warning, exactly 15.0% → no warning, 7.5%
  with nothing queued → the "so far" wording, and the `mark` step's how-link target.

### 5. Post-advance read points at History

- `compare1` became `growthResponse` and now points at **History** rather than Learn's Then vs. Now: Overview charts for
  year-by-year basal area and average diameter, plus each recorded year's observed outcome (living stems and basal area
  before → after, light, undergrowth, deaths). The individual Crop Tree's own diameter growth in the Tree panel is kept as
  the second half of the comparison.
- The step id changed on purpose. `main.js` `NEXT_ACTION_BY_STEP` still maps the old `compare1` to Learn → Then vs. Now; with
  the new id that stale highlight is simply inert instead of actively contradicting the card. `main.js` is outside this
  fence, so the mapping itself was not edited.

> Deviation from the packet, deliberate: there is **no "Growth & Response" section** anywhere in the repository at this base
> (searched every local and remote branch). The History drawer offers *Overview charts* plus per-year detail headers such as
> *Observed Outcome*. The copy therefore points at History's real controls and calls the reading what it is — the growth and
> response of the stand — instead of naming a section that does not exist. If the History drawer gains a *Growth & Response*
> section in a later lane, only this copy needs re-pointing.

### 6. Chapter 2 is now part of the thinning cycle

- `intro` ties the chapter to ongoing review-cycle thinning: felling continues across cycles both to keep releasing Crop
  Trees and to keep enough light reaching the ground.
- `inspect-gap` says plainly that a gap still reading as low light after Chapter 1's thinning is not a dead end: mark a few
  more crowns around the gap and fell them first; light rises once those crowns are down and the work is executed.
- `choose-planting` (and `inspect-gap`) make the species difference explicit: **European beech tolerates deeper shade and
  still grows in a modest gap; Sessile oak needs a brighter canopy opening and barely grows in shade.** The `how` matches the
  species to the light just read.
- `inspect-young-trees` and `chapter2-complete` close the loop: if the canopy closes over the young trees again, the next
  review-cycle thinning is the answer, not more planting.
- Step ids, kinds and prompts are unchanged, so the existing Chapter 2 regression battery (R2/R3/R4) still exercises exactly
  the same routing.

## Files changed

| File | Change |
|---|---|
| `src/Ui/multi/tutorial/lessons/01-reading-releasing.js` | new step order and camera step, candidate-overlay intro, crowding wording, shortcuts, merged thinning step, History pointer |
| `src/Ui/multi/tutorial/lessons/02-next-generation.js` | Chapter 2 copy reworked around ongoing thinning and species light needs |
| `src/Ui/multi/tutorial/runner.js` | `howTopic` deep link inside "Show me how"; `renderThinningWarning`; progress note now uses `CHROME.thinningGoalNote` |
| `src/Ui/multi/tutorial/checks.js` | `reductionPercent`, `thinningTotalReduction`; `thinningReductionReached` compares at one decimal |
| `src/Ui/multi/tutorial/curriculum.js` | warning/goal strings, progress-release note |
| `src/Ui/multi/encyclopedia/links.js` | Chapter 1 topic map refreshed (`camera`, `growthResponse`; `compare1`/`reviewPlan` removed), `mark` unlock entry |
| `src/Ui/multi/encyclopedia/topics.js` | Crown Thinning topic uses "crowding share" (practical list + keywords) |
| `tests/encyclopedia/encyclopedia.test.mjs` | Chapter 1 flow/copy section; competitor/habitat unlock order corrected for the new sequence |
| `tests/tutorial-planting/chapter2.test.mjs` | Chapter 2 ongoing-thinning assertions; one-decimal target and warning unit tests; runner/copy wiring |

`tests/intro-three-page/check-intro-contract.mjs` needed no change (it asserts the intro pages, the Starting Menu and
`runner.js` patterns that were not touched) and still passes 128/128.

## Gates (bare minimum, as pinned)

| # | Command | Result |
|---|---|---|
| 1 | `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` (SDK 8.0.133) | **Build succeeded, 0 warnings, 0 errors** |
| 2 | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | **MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag** |
| 3a | `node tests/intro-three-page/check-intro-contract.mjs` | **checks=128 failed=0** |
| 3b | `node tests/tutorial-planting/chapter2.test.mjs` | **45 tutorial-planting assertions PASS** |
| 3c | `node tests/encyclopedia/encyclopedia.test.mjs` | **checks=29 failed=0** |
| 4 | browser screenshot matrices, legacy Edge suites, `selftest.sh`, `Core.Tests`, Unity | **skipped, as instructed** |
| 5 | protected ports `:33767`, `:43649`, `:46593` | **untouched; no server started** |

`.p0ref` was produced by the documented `build/build-p0-core-ref.sh` bootstrap because gate 1 cannot run without it; it is
git-ignored and no tracked file under it changed.

## Not verified here (for the integrator)

1. **Independent review.** Codex GPT-6.2 Sol was not available in this session. `REVIEW-PACKET.md` lists exactly what to
   check and returns a PENDING verdict rather than a fabricated one.
2. **A real browser playthrough.** No rendered run was made. Two things are therefore unproven by observation, not by
   reasoning: that a 15–25% first thinning is reachable with the starter woodland's ~288 Sitka (the pre-existing
   `thinningReductionReached` gate already demanded 15%, and the tutorial's own 12–16 Crop Trees × 1–2 rivals is the intended
   route), and how the warning reads inside the real 400 px dock.
3. **Chapter 2 light reading after extra felling.** The copy says light rises once crowns are down and the work is executed;
   that follows from the documented light model (living crowns shade, felled crowns do not) but was not observed in a browser.
4. **Legacy browser drivers outside the fence** still expect the old flow and will need re-pointing before any full-suite
   run: `tests/floating-tutorial-ux/drive-floating-tutorial.mjs` (`wave1`/`execute1`/`compare1` highlights),
   `tests/tutorial-flow-fix/drive-tutorial-flow.mjs` (the "6 Crop Trees" wave-1 drive),
   `tests/tutorial-part1-ui/drive-tutorial-part1.mjs`. They are excluded from this lane by the packet's bare-minimum scope.
5. **Stored progress from the old sequence.** `schemaVersion` stays 1 and storage is still accepted, but a browser that had
   already reached `reviewPlan`/`compare1` has those ids in `completedStepIds`; the new ids (`growthResponse`) are treated as
   not yet done, so a returning player resumes at the first new step instead of mid-chapter. No data is lost and nothing
   throws; a `Reset Tutorial Progress` is the clean way through.
