# Track 2 — Author Handoff: Interactive 3D Tree Marking + Scenario 1 Tutorial

- **Branch:** `docs/track2-3d-marking-tutorial-spec-20261219`
- **Base (context commit):** `300d6796ea990a0dd991292db33662d88b618711` (`origin/integration/2d-sim`, confirmed after
  `git fetch origin --prune`)
- **Unity reference (read-only, via `git show`):** `origin/feat/unity-ccf-bark-paint-marks-20261218` at
  `2e156ee5284b1648f7b2367db50982796901be38`; marking conventions from `MARKING-SCHEME-REF.md` at `dc825604`
- **Scope:** docs and prototype only. No production code, tests, scenes, settings or coordination files were edited. Nothing
  was merged.
- **HEAD:** the commit that adds this file is the branch tip. It cannot name its own SHA, so the pushed tip is reported in the
  return to the coordinator. Content tip before this file: `44914bf0febe4240e58ccebe1a3a01c6acf69b96`.

## 1. Files written

| Deliverable | Path | Commit |
|---|---|---|
| A — live codebase audit | `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261219/00-LIVE-CODEBASE-AUDIT.md` | `77fb024e`, wording `44914bf0` |
| B — product design and tutorial flow | `specs/interactive-3d-marking-tutorial-v1/01-product-design-and-tutorial-flow.md` | `eaae571a`, `2247c5d3` |
| B — technical architecture and bridge contract | `specs/interactive-3d-marking-tutorial-v1/02-technical-architecture-and-bridge-contract.md` | `eaae571a` |
| B — 3D HUD, controls and accessibility | `specs/interactive-3d-marking-tutorial-v1/03-3d-hud-controls-and-accessibility.md` | `eaae571a` |
| B — phased implementation and verification plan | `specs/interactive-3d-marking-tutorial-v1/04-phased-implementation-and-verification-plan.md` | `eaae571a`, wording `44914bf0` |
| C — storyboard / HUD prototype (self-contained, offline) | `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261219/preview/index.html` | `2247c5d3` |
| C — prototype smoke harness (check aid, not game code) | `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261219/preview/smoke-harness.html` | `44914bf0` |
| D — this handoff | `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261219/AUTHOR-HANDOFF.md` | branch tip |

Read order: audit executive summary → spec 01 §2–§4 → open the prototype → specs 02, 03, 04.

## 2. Verified vs inferred

**Verified by reading code at the pinned SHAs** (each is cited with file and line in the audit):

- The bridge endpoints, guards, 60 s lease, walk states and net-change recording exist as described (audit §1).
- The browser always sends `observeOnly: true` (`walk.js:253`), so no rack walk is interactive today (G-B1).
- Unity submits marks once on exit, not per press (`RackSession.cs:305`), and a crash or expiry discards them (G-B3).
- Habitat marks are session-only and are not written to saves (`StandRecords.cs:3-5`, G-B10). Crop and pending-fell marks are
  saved.
- `rack1ReleaseLinks` is built only from 2D competitor batches (`checks.js:392-457`), so 3D fells cannot satisfy the Stage 1
  release gates today (G-T1).
- No tutorial step, check or copy references a 3D walk (G-T3).
- The launcher CLI flags, the `ccf-walk-rack-3d` message and walk-cancel-on-exit (audit §2).
- The two account-bearing URLs are in `Core/TrustTables.cs` and `tests/Core.Tests/Program.cs`, not in the launcher (audit §2.4).
- Unity keys, hover bar, observe-only gating, trunk-fit paint and the skip-and-log fallback (audit §3).

**Inferred, not run:**

- The slash angle is about 45° on thin stems and steeper on thick ones (geometry read from `RackPaintMarks.cs`).
- The retry and lost-reply failure modes in G-B4.
- `cropTreeCountIncreased` and `habitatTreeCountAtLeast` would be met by 3D marks after the return re-read (G-T2).
- `walk.test.mjs` expects "no new marks staged" text that `walkSummary` does not appear to produce (audit §5). It was not run
  and is reported only, not acted on.
- Loopback latency is milliseconds (spec 02 LM-4). It is to be measured in Lane C.

**Proposals, not facts:** the whole of specs 01–04, including contract 2, the new `walk-mark` and `walk-review` steps, the
objective targets and every refusal sentence. Forestry numbers that are not in code are labelled GAMEPLAY CALIBRATION or
ASSUMPTION — NEEDS RESEARCH where they appear. Irish CCF mark shapes and colours follow `MARKING-SCHEME-REF.md` (`dc825604`,
citing Pro Silva Ireland pp. 84–87) and are not re-derived here.

**The prototype is a mock.** Its rule checks mirror the Core refusal codes for the storyboard only. It is not the engine, and
its trees, traits and numbers are illustrative.

## 3. Checks run

| Check | Result |
|---|---|
| `git fetch origin --prune`; `git rev-parse origin/integration/2d-sim` | `300d6796ea990a0dd991292db33662d88b618711`, matches the packet |
| `node --check` on the prototype script | **Not run.** Node.js is not installed in this session. |
| Prototype script parse with Windows Script Host, JScript engine (`cscript //E:jscript`, parse via `new Function`, no execution) | `PARSE OK (51885 chars)` |
| Same parse with the Chakra engine (`//E:{16d51579-a30b-4c8b-a276-0ff4dc41e755}`) | `PARSE OK (51885 chars)` |
| Negative controls for the parse checker | Broken object literal → `PARSE ERROR … (1028)`, exit 1; arrow function under Chakra (ES5 only) → `PARSE ERROR: Syntax error (1002)`, exit 1. So the checker does catch errors. |
| Offline check: grep the prototype for `http`, `src=`, `href=`, `@import`, `url(` | Only the SVG namespace string and internal `url(#…)` references. No network resources. |
| Headless Edge smoke: `msedge --headless --disable-gpu --allow-file-access-from-files --virtual-time-budget=15000 --dump-dom preview/smoke-harness.html` (fresh throwaway profile outside the repo) | **27 PASS, 0 FAIL, `ERRORS: none`.** Covers: Flow A card, mock labels, walk opens, 8 trees, welcome card, hover bar two lines, C/H/X/Backspace/U, blue ring painted, Habitat-protection refusal and toast, rival-to-Crop-Tree reason, objective progress, Esc pause, return advances to `walk-review`, Work Plan shows staged marks awaiting approval, receipt counts 3 net marks, 1280×720 toggle, no-desktop fallback and 2D route, Flow B briefing. |
| `git diff --name-only 300d6796…HEAD` | Only the paths in §1 (see the coordinator return for the final output) |
| Privacy grep over every file above and every commit message (Windows and POSIX user-home paths, GitHub URLs, e-mail address pattern, host, worktree and account names) | No hits in files. Commit messages carry only the non-personal placeholder author `CCF Agent` (an `.invalid` domain) and the required `Co-Authored-By` trailer. |

**Not run:** any Unity editor or player, any `dotnet build`/`dotnet run`/`dotnet test`, any repository test suite (Core.Tests,
UnityBridge.Tests, quick-mark, tutorial stages, walk-rack, `2d-gate.sh`), Playwright, and any desktop-launcher run. The headless
smoke ran the prototype only, not the game page. Nothing here claims runtime verification of the game.

## 4. Open owner decisions

Each has a labelled default so implementation lanes are not blocked. The specs use these numbers.

- **OD-1 Flow A (hybrid) or Flow B (3D-first).** Default: **Flow A** (spec 01 §2). The 2D route stays complete (BR-1…BR-4),
  and the 3D walk is one new step plus a review step in Stage 1. Flow B is kept as an outline and a prototype toggle only.
- **OD-2 Replacement text for the two account-bearing URLs** in `Core/TrustTables.cs` (8 lines) and the two
  `Core.Tests` constants. Default: repository-relative paths at the cited commit (spec 04 Lane B step 3). The packet called these
  "launcher" links, but they live in the 2D Core. Changing them changes the CLI-printed `OriginalTrustTable.Digest()` and
  `DerivedCatalog.Digest()`, so the lane must record old → new values. Please confirm the text and that Core is in scope.
- **OD-3 Art for a "Minor sweep" Sitka form.** Engine defect notes need a matching Unity form (spec 02 RD-2). Default: until an
  approved art brief exists, map Minor sweep to the nearest clean form and add no new models.
- **OD-4 Persist Habitat marks in saves.** Default: **keep session-only** (no save-schema change in Track 2). Tutorial copy warns
  per BR-5. If wanted, it should be a separate, reviewed save-schema task.
- **OD-5 Optional Stage 5 3D sentence, and the objective targets** (1 Crop Tree, 1 Habitat Tree, 2 competitors; GAMEPLAY
  CALIBRATION). Default: targets as written, Stage 5 sentence **off** until the owner approves it.

## 5. Notes for implementers (not decisions)

- **Staged-paint flicker.** Staged paint (spec 03 PF-2) appears before the server answers. In the prototype that wait is a mock
  220 ms. Because the client does no rule filtering (spec 02 SST-3), a refused press briefly shows staged paint and then reverts.
  Lane C may prefer to wait for the reply before painting when measured latency is low.
- **Tab.** Legacy Scenario One screens also read Tab (`ScenarioOneManager.cs:586-591`). Lane C must confirm no conflict in
  rack-walk mode. U is safe: "uproot" is forced off in walk mode (`ForestPlayer.cs:266-269`).
- **Ecology.** Nothing in these docs claims a mark choice is ecologically right beyond the cited source conventions and the
  existing engine rules. Teaching copy about why a tree is a good Crop or Habitat Tree must keep that standard.
- Lanes A–D and their file sets, gates and the 14-step Windows playthrough are in spec 04. Lane C bases on the bark-paint
  branch, not on `integration/2d-sim`.
