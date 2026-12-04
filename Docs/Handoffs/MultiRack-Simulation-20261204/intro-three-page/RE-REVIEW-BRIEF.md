# FOCUSED RE-REVIEW BRIEF — startup-race repair

| Field | Value |
|---|---|
| Reviewer | Same independent route: **Codex GPT-6.2 Sol**, `medium` (`codex_3/gpt-6.2-sol/medium`); different family from the Claude builder |
| Review worktree (your docs-only write lane) | `/home/jer/Development/CCF-worktrees/intro-3page-review` |
| Review branch | `review/multi-2d-intro-three-page-v1` at `59d436fe…` (your original review commit) |
| Repaired candidate (read-only) | `/home/jer/Development/CCF-worktrees/intro-3page` branch `feat/multi-2d-intro-three-page-v1` at `91a3594e2c22cf2a053d74585d30733365d2a823` |
| Repair code SHA | `0e1948a92477a31db7db76d6600416d61b882f6d` (fix + race test `d67c5667`, repair docs `0e1948a9`) |
| Source base | `c0fc3484b9adcf0b05f19916143ecce24a6b4b9e` |
| Original decision | `NEEDS CHANGES` in your `INDEPENDENT-REVIEW.md` @ `59d436fe`, BLOCKER: legacy opening takeover after Begin on a delayed first render |
| Repair brief | `Docs/Handoffs/MultiRack-Simulation-20261204/intro-three-page/REPAIR-BRIEF.md` (repair candidate) |
| Repair result | `Docs/Handoffs/MultiRack-Simulation-20261204/intro-three-page/REPAIR-RESULT.md` |
| Coordinator repair evidence | `Docs/Handoffs/MultiRack-Simulation-20261204/intro-three-page/evidence/coordinator-repair-verification.md` |

## Scope

This is the **one** focused re-review of the repaired blocker. Do not reopen the whole design review. Confirm:

1. The BLOCKER is actually fixed on the repaired candidate under the delayed-boot order.
2. The fix is minimal and does not regress the settled path, the Learn re-entry, the design, the assets, the CSP route or
   the fence.
3. The contract-test update is not weaker than before and the new race test is real (not a stand-in).
4. The **MINOR** OFL trailing-whitespace item remains accepted, unchanged, for byte-identical upstream provenance.
5. Any new defect introduced by the repair is recorded; do not fix it.

## Repaired candidate facts (verify, do not trust)

- `src/Ui/multi/intro/intro.js`: `dialog.dataset.introShown = 'true'` is set once, immediately after `showModal()`.
  `begin()`/`close()` never clear it.
- `src/Ui/multi/tutorial/runner.js`: `maybeOpenOpening()` returns early when `introShown === 'true'` or
  `introActive === 'true'` (settled-path fallback). `openIntro()`, Learn, lessons and simulation are unchanged.
- `tests/intro-three-page/check-intro-contract.mjs`: updated to the new suppression form and now also asserts
  `introShown` is set after `showModal()` and is never cleared.
- `tests/intro-three-page/run-intro-race.mjs`: new real-server/CDP test that holds `*api/multi/stand*`, runs
  Next → Next → Begin, releases, and checks the legacy opening stays closed and focus stays on `#map-heading`, then
  checks Learn still opens the tutorial introduction.
- Only these paths plus docs changed versus `f4e04498`; `PlayerApi.cs`, `src/Core/**`, `map/view25d/**`,
  `dialogs/woodland.js`, the frozen lessons, `Assets/**`, `Packages/**`, `ProjectSettings/**` and `Docs/Project/**`
  remain untouched.

## Gates to re-run (in the repaired feature worktree, read-only)

```bash
export DOTNET_ROOT=/home/jer/.dotnet
export PATH=/home/jer/.dotnet:/home/jer/.local/share/vite-plus/bin:$PATH
cd /home/jer/Development/CCF-worktrees/intro-3page/Tools/MultiRackSitkaP1Lab

dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
node build/2d-gate/module-graph.mjs
node tests/intro-three-page/check-intro-contract.mjs
node tests/intro-three-page/run-intro-three-page.mjs /tmp/intro-three-page-evidence-rereview
node tests/intro-three-page/run-intro-race.mjs /tmp/intro-three-page-evidence-rereview
```

`.p0ref` is seeded in the feature worktree with the pinned hash. Do not run `build-p0-core-ref.sh`. You may also run
your own independent delayed-boot probe; the coordinator's probe now reports
`AFTER {"introOpen":false,"dialogs":[],"focus":"map-heading","tutorialOpen":false}`.

Excluded and **NOT TESTED**: Core/Corridors/Save suites, 2.5D suites, `compact-frame`, `selftest.sh`, full
`build/2d-gate.sh`, Unity, other `/multi` browser drivers, other viewports, Edge/Firefox, asset-failure injection,
automated pixel comparison.

## Decision and write

Update `Docs/Handoffs/MultiRack-Simulation-20261204/intro-three-page/INDEPENDENT-REVIEW.md` on the review branch:

- keep the original review history and its original `NEEDS CHANGES` finding;
- add a clearly labelled **Re-review after repair** section with the repaired candidate SHA (`91a3594e`), the repair
  code SHA (`0e1948a9`), your re-run gate matrix (`PASS`/`FAIL`/`NOT TESTED`), and a focused assessment of the fix,
  the contract-test change and the race test;
- end with exactly one current decision line:
  - `INTEGRATION DECISION: APPROVE`
  - `INTEGRATION DECISION: NEEDS CHANGES`
- do not modify implementation, the packet, the repair brief/result or the coordinator evidence;
- commit docs-only with `Executed-By: codex_3/gpt-6.2-sol/medium`;
- push **both** branches:
  ```bash
  git push origin feat/multi-2d-intro-three-page-v1
  git push origin review/multi-2d-intro-three-page-v1
  ```
- then **STOP before merging**. Do not open or merge a PR. Do not push to `integration/2d-sim` or `origin/main`.

At the end report: review HEAD, the review commit SHA, the final decision, the pushed branch SHAs, and any new finding
with exact evidence.
