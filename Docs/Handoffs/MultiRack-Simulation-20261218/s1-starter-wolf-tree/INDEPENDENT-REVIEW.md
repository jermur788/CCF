# Independent review: Stage 1 `mark` wording (Scenario 1 starter wolf tree)

- **Commit reviewed:** `8b4598487842cf1336d259ae179e052b6d50cce9` on `fix/multi-2d-s1-starter-wolf-tree-20261218`
- **Base:** `origin/integration/2d-sim` = `4a8786bad1482feb60e3abf364122dad0ccfc4a5` (confirmed as the merge base)
- **Review branch:** `review/multi-2d-s1-starter-wolf-tree-20261218`, created at the reviewed commit. Nothing in the work under review was changed.
- **Accepted outcome under review:** owner decision "go with the light rewording of the mark step". Only paragraph 1 of the Stage 1 `mark` note changes. Selection logic (`releaseExample()`) and everything else stays the same.

## Commands run and results

All commands ran from `Tools/MultiRackSitkaP1Lab` with the packet's external seed, targets, `DOTNET` and scratch `TMPDIR` settings, one server-backed run at a time. The reference builder and `.p0ref` were not used.

| Command | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Build succeeded, 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 48 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `node --test tests/s1-starter-wolf-tree-20261218/mark-wording.test.mjs` | 2 passed, 0 failed |
| `node --test tests/b11-playtest-fixes-20261218/stands.test.mjs` | 3 passed, 0 failed. Logged `MA-A-0099 26.2 cm vs max 24.8 cm` and `94 proposals checked` |
| `git diff --check 4a8786ba..8b459848` (repository root) | Clean |
| `git diff --name-only 4a8786ba..8b459848` | 4 files, all inside the allowed fence (listed below) |
| Byte comparison: base lesson with the old paragraph 1 swapped for the new one, compared with the head lesson | Old paragraph occurs exactly once. Result is byte-identical to head. |
| `git diff --quiet 4a8786ba..8b459848 -- …/tutorial/runner.js` | No change. `releaseExample()` is untouched. |
| Privacy scan of added lines in `git diff 4a8786ba..8b459848` (home and drive paths, email pattern, personal-name fragments) | No matches |
| Independent Year-0 starter probe (disposable, scratch only, described below) | Matches the handoff, details below |
| Mutation check of the new test (disposable copies in scratch, described below) | Fails on every tested regression |

Not re-run: `wave3.test.mjs` and `chapter2.test.mjs`. The builder and coordinator report the same single failure on base and head (13 versus 12 cards, 8 versus 7 steps). This change touches neither the card count nor the Stage 2 / Chapter 2 step lists, which were confirmed byte-identical.

### Changed files (all allowed)

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js` (1 line: the `mark` note)
- `Tools/MultiRackSitkaP1Lab/tests/s1-starter-wolf-tree-20261218/mark-wording.test.mjs` (new)
- `Docs/Handoffs/MultiRack-Simulation-20261218/s1-starter-wolf-tree/BUILD-HANDOFF.md` (new)
- `Docs/Handoffs/MultiRack-Simulation-20261218/s1-starter-wolf-tree/routing-ledger.jsonl` (new, 2 lines)

No forbidden path (`src/Core/**`, `map/**`, `panels/**`, `main.js`, `store.js`, `multi.css`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `.p0ref`) was touched.

## Check 1: scope of the lesson change

In the lesson file, the only changed bytes are paragraph 1 of the Stage 1 `mark` step's `note`. Paragraph 2, the `\n\n` separator, the `mark` step's `how`, `why`, `releaseExample`, `fieldTagKey`, check and every other step in `LESSON`, `STAGE_2` and `FAST_RHYTHM` are byte-identical to base. Reproduce by replacing the old paragraph 1 text in `git show 4a8786ba:<lesson path>` with the new one and comparing it to the head file.

## Check 2: does the new text match what the player sees?

A disposable probe in scratch used `makeScratch`/`withServer` from `tests/tutorial-flow-fix/harness.mjs` and the same API pattern as `woodland()` in `stands.test.mjs`. It created a fresh starter from `LESSON.starter` (custom recipe, Money off, `NeutralLegacy`; no year advanced). It then classified every tree with the UI's own `fieldTagData`/`competitorTag`, requested `competition` for every crop candidate in both racks, and ran the real `releaseExample()`.

| Rack | Trees | Class A (straight) | Class B (sweep) | Class C | Coarse tags | Crop candidates | Top-five entries | Coarse in top five |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| MA-A (Rack 1) | 126 | 95 | 30 | 1 (MA-A-0122, coarse branching, 21.2 cm, Habitat Candidate) | 1 | 19 | 95 | 0 |
| MA-B (Rack 2) | 126 | 99 | 27 | 0 | 0 | 15 | 75 | 0 |

Guided example (Rack 1): `MA-A-0099` (26.2 cm), Field Tag 1 = `MA-A-0093`. Its five rivals are MA-A-0093 (21.6 cm, straight, below, CoDominant), MA-A-0095 (22.4, straight, below, CoDominant), MA-A-0096 (21.8, straight, below, CoDominant), MA-A-0101 (18.6, sweep, below, Subdominant) and MA-A-0103 (20.4, straight, below, Subdominant). None is shielded. This matches the handoff exactly.

Against the new text:

- "If you see a wolf tree … it is usually the first rival to remove." This is conditional, so it is true even though no Rack 1 candidate has a coarse tree in its top five. It agrees with the generic field-tag key sample in `runner.js` (`Rank 1 · coarse wolf · crown above: a strong first choice`), which is still shown on the `mark` card (`fieldTagKey: true`) and now reads as the "if you see one" case.
- "This young plantation has very few wolf trees". True: 1 of 252 stems is coarse, and that one is shielded. "Young" for a 25-year-old first-thinning stand is consistent with the lesson's even-aged plantation framing.
- "most rivals here are straight neighbours". True: 4 of 5 guided rivals are straight, and 75% (Rack 1) or 79% (Rack 2) of stems are Class A.
- "Choose the one whose crown presses hardest on your Crop Tree." This works with paragraph 2 ("A slightly shorter rival (▼) can still crowd the crown"), which matters because every guided rival is ▼.
- Free play and later stages: the `mark` step is in `LESSON` (Stage 1) only. Its check and `releaseExample` read are gated by `woodlandIsStarter`, and the Scenario 1 Replica (free play) is excluded from that check, per the comment in `runner.js`. No other module, encyclopedia topic or Stage 2–5 step quotes this text (`grep -rni "wolf tree\|big bad wolf"` over `src`/`tests` finds only the lesson and the new test). The "this young plantation" claim is therefore only shown against the starter it describes.

## Check 3: can the new test pass while broken?

Test 2 genuinely compares against base. It loads the lesson blob at `4a8786ba` from Git, substitutes only paragraph 1, and deep-compares all of `LESSON.steps`. To mutation-test it, I copied the test plus variants of the lesson into a scratch tree (with `GIT_DIR` pointed at this repository so `git show` resolves). Results:

| Lesson variant | Result |
|---|---|
| Head, unchanged | 2 pass |
| Base wording | fails |
| Paragraph 2 changed | 2 fail |
| `mark.how` changed | test 2 fails |
| Another step's `id` changed | test 2 fails |
| `mark.fieldTagKey` flipped | test 2 fails |
| `competitors` step prompt changed | test 2 fails |

No false pass was found for anything the test claims to cover.

## Findings

No blocking findings.

- **N1 (note, copy polish).** "straight neighbours of a similar size" is a little loose for the guided example. The rivals are 18.6–22.4 cm against a 26.2 cm Crop Tree (about 71–86% of its DBH), and all five are ▼ below. That is fair for an even-aged plantation, and paragraph 2 covers ▼ rivals, so this is not a false statement. Reproduce with the probe above.
- **N2 (note, copy polish).** "Choose the one whose crown presses hardest" sits slightly against the unchanged `why` ("The highest rank alone does not tell you what to cut"), because players are likely to read "presses hardest" as rank 1. The text is not contradictory, since shields and stem form still apply. Optional future polish only.
- **N3 (note, coverage).** Test 2 compares `LESSON.steps` only, not `STAGE_2`, `FAST_RHYTHM` or `LESSON`'s top-level fields. I confirmed those are byte-identical for this commit, so this is not a gap in what was claimed. The test also needs the base commit in the local object store. In a shallow clone it errors loudly rather than passing.
- **N4 (note, record-keeping).** The opening paragraph of `BUILD-HANDOFF.md` still says "No selection, tutorial text, tests … changed". That was true at the stop-rule commit, and the later "Owner decision: light rewording" section explicitly supersedes it. Read on its own, though, the opening paragraph is stale. The other statements I could check (counts, IDs, DBH values, command results, file list, byte identity) match my independent runs.
- **N5 (note, record-keeping).** `routing-ledger.jsonl` lines are well formed and consistent with history. Entry 1 lists `1fb55f34`, and its own ledger commit is `deda9266`. Entry 2 has `start` = `deda9266` and commits `aad64e15` and `d2ba89e0`, and its own ledger commit is `8b459848`. `resolved` is honestly recorded as `UNKNOWN`.

Not verified: no browser playthrough of the Stage 1 card, no Unity run, no integration. This review does not merge, open a PR, or touch any branch other than the review branch.

INTEGRATION DECISION: APPROVE
