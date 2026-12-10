# Independent Delta Review: Opening Title Screen v10

**INTEGRATION DECISION: APPROVE**

| Field | Value |
|---|---|
| Candidate branch | `origin/feat/multi-2d-intro-title-v10-detail-v1` at `a679c5b418a6312bba39a9bfbbc95f95ebef2a12` |
| Base branch | `origin/integration/2d-sim` at `2f75a026063da98b36fe35d12dcec6de64944125` |
| Review branch | `review/multi-2d-intro-title-v10-detail-v1` (branched from `a679c5b418a6312bba39a9bfbbc95f95ebef2a12`) |
| Handoff reviewed | `Docs/Handoffs/MultiRack-Simulation-20261210/intro-title-v10/BUILD-HANDOFF.md` |
| Review date | 2026-12-10 |

## Findings Summary

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 0 |
| Minor | 0 |
| Nit | 0 |

### Findings (`file:line`)

None.

## Scope and Forbidden-Path Audit

`git diff --name-status 2f75a026063da98b36fe35d12dcec6de64944125..a679c5b418a6312bba39a9bfbbc95f95ebef2a12` contains exactly 5 files:

1. `A Docs/Handoffs/MultiRack-Simulation-20261210/intro-title-v10/BUILD-HANDOFF.md`
2. `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/ccf-intro-page-0-title-2560x1440.webp`
3. `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.css`
4. `M Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs`
5. `M Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-three-page.mjs`

- Forbidden paths (`src/Core/**`, `src/Ui/multi/map/view25d/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `.p0ref`): **none touched**.
- `origin/main` (`bdeb6a324acaf4129c10fb0846faac8b64974360`): **untouched**.
- Personal names check across all 5 changed files and commit `a679c5b4` metadata (`CCF Agent <agent@ccf.local>`): **none found**.
- Repository-wide search under `Tools/MultiRackSitkaP1Lab/` for stale pins (`596974`, `6b282d90`, `9.6cqw`): **no stale assertions or rules remain** (the only remaining `9.6cqw` mentions are historical rationale comments in `intro.css:66` and `run-intro-three-page.mjs:199`).

## Technical Verification

### 1. Page 0 Painting (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/ccf-intro-page-0-title-2560x1440.webp`)

- Byte size: `689346` bytes (`673.2 KiB` / `689.3 KB`), within the 300–800 KB per-page budget.
- SHA-256: `cba3eb764eba3b9b2874ff83e7b8d999c7060992d062de1e35e8987972591b94`.
- Format and dimensions: RIFF WebP (VP8), `2560x1440`.
- Matches expected values, `check-intro-contract.mjs:174`, `run-intro-three-page.mjs:23`, and `BUILD-HANDOFF.md:46`.
- Base v8 art in `2f75a026` independently verified as `596974` bytes (`583.0 KiB`), SHA-256 `6b282d90bb96da4b82d29b1b3eeb4354f70bec7810ce29dc33b0b48cfd43c2c9`, matching `BUILD-HANDOFF.md:47`.

### 2. Title CSS (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.css`)

- `intro.css:78`: `.pv .title0 .t-main` `font-size` changed from `9.6cqw` to `8.64cqw` (exact 10% reduction: `9.6 * 0.9 = 8.64`).
- `intro.css:66`: header comment updated to record the `8.64cqw` size decision.
- No other selectors, properties, anchors (`left:5.2cqw; bottom:12cqw`), margins, or layout rules changed.

### 3. Tests, Pins, Bounds, and Arithmetic

- `check-intro-contract.mjs:94`: rule-string assertion updated to `.pv .title0 .t-main{font-size:8.64cqw;line-height:.9;letter-spacing:-.022em;margin-top:.8cqw;white-space:normal;width:min-content}`, matching `intro.css:78` byte-for-byte.
- `check-intro-contract.mjs:174`: page 0 art pin updated to `689346` bytes and `cba3eb764eba3b9b2874ff83e7b8d999c7060992d062de1e35e8987972591b94`.
- `run-intro-three-page.mjs:23`: page 0 served-bytes pin updated to `689346`.
- `run-intro-three-page.mjs:199-203`: bounds arithmetic verified:
  - `.t-main` (two lines at `line-height: .9`):
    - Expected new height: `8.64 * 0.9 * 2 = 15.552cqw` (`15.55cqw`).
    - Asserted bounds: `(0.0864 * 0.9 * 1.9, 0.0864 * 0.9 * 2.1)` = `(14.7744cqw, 16.3296cqw)`.
    - New `15.552cqw` sits centered in bounds; old `9.6 * 0.9 * 2 = 17.28cqw` exceeds the `16.3296cqw` upper bound and is rejected.
  - Lockup `.title0` total height (`.t-kick` `1.5*1.2 = 1.80cqw` + `.t-main` `margin-top 0.80cqw` + `15.552cqw` + `.t-sub` `margin-top 1.60cqw` + `2.55*1.2 = 3.06cqw`):
    - Expected new height: `22.812cqw` (`~22.8cqw`).
    - Asserted bounds: `(21.0cqw, 24.0cqw)`.
    - New `22.812cqw` sits cleanly inside bounds; old `24.54cqw` (`1.80 + 0.80 + 17.28 + 1.60 + 3.06`) exceeds the `24.0cqw` upper bound and is rejected.
  - At `1920x1080`, old sizes compute to `331.78 px` (`.t-main`) and `471.17 px` (lockup), consistent with the builder's logged mutation failure (`331.75 px` / `471.11 px` in `mutation-old-size.log`).

### 4. Handoff Accuracy (`Docs/Handoffs/MultiRack-Simulation-20261210/intro-title-v10/BUILD-HANDOFF.md`)

- Branch name, base SHA (`2f75a026063da98b36fe35d12dcec6de64944125`), and untouched `origin/main` SHA (`bdeb6a324acaf4129c10fb0846faac8b64974360`) all match Git.
- File list (5 files), art byte counts, KiB conversions, SHA-256 hashes, size-bound math, and non-verified boundaries match the diff and external gate evidence logs.

## Commands Run and Results

| Command | Result |
|---|---|
| `git fetch origin && git rev-parse origin/feat/multi-2d-intro-title-v10-detail-v1 origin/integration/2d-sim` | Exit 0: `a679c5b418a6312bba39a9bfbbc95f95ebef2a12`, `2f75a026063da98b36fe35d12dcec6de64944125` |
| `git rev-parse a679c5b418a6312bba39a9bfbbc95f95ebef2a12^ origin/main` | Exit 0: parent `2f75a026063da98b36fe35d12dcec6de64944125`, `origin/main` `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| `git diff --name-status 2f75a026063da98b36fe35d12dcec6de64944125..a679c5b418a6312bba39a9bfbbc95f95ebef2a12` | Exit 0: 5 files (`1 A`, `4 M`), no forbidden paths |
| `stat -c '%s %n' Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/ccf-intro-page-0-title-2560x1440.webp` | Exit 0: `689346` bytes |
| `sha256sum Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/ccf-intro-page-0-title-2560x1440.webp` | Exit 0: `cba3eb764eba3b9b2874ff83e7b8d999c7060992d062de1e35e8987972591b94` |
| `file Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/ccf-intro-page-0-title-2560x1440.webp` | Exit 0: `RIFF (little-endian) data, Web/P image, VP8 encoding, 2560x1440` |
| `cd Tools/MultiRackSitkaP1Lab && NODE_OPTIONS=--no-warnings node tests/intro-three-page/check-intro-contract.mjs` | Exit 0: `INTRO-CONTRACT-SUMMARY checks=142 failed=0` |
| `cd Tools/MultiRackSitkaP1Lab && node build/2d-gate/module-graph.mjs /tmp/mg.json` | Exit 0: `MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `cd Tools/MultiRackSitkaP1Lab && NODE_OPTIONS=--no-warnings node tests/theme/theme.test.mjs` | Exit 0: `PASS 27 checks` |
| `cd Tools/MultiRackSitkaP1Lab && NODE_OPTIONS=--no-warnings node tests/view25d-slice/test-intro-opening-helper.mjs` | Exit 0: `INTRO-OPENING-HELPER PASS: 9 assertions` |
| `ls -la Tools/MultiRackSitkaP1Lab/.p0ref` | Not present (`No such file or directory`) |

### Skipped Checks

- `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` and browser suites (`tests/intro-three-page/run-intro-three-page.mjs`, `tests/intro-three-page/run-intro-race.mjs`): **skipped** because `Tools/MultiRackSitkaP1Lab/.p0ref` (`SitkaLab.Core.dll`) is not present in this clean Git worktree and `build-p0-core-ref.sh` was not run per review instructions.
- Builder's logged evidence in the external `gate-evidence-v10` directory (`three-page.log`: 188 checks PASS; `mutation-old-size.log`: 2/188 expected size-bound FAILs; `race.log`: 15 checks PASS) was inspected read-only and matches `BUILD-HANDOFF.md`.
