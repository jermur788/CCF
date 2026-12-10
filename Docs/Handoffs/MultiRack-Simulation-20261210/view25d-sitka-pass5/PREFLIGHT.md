# PREFLIGHT — Sitka Pass 5 wiring

Recorded by: DeepSeek V4.1 Flash (coordinator, read-only)
UTC: 2026-12-10T15:41:51Z

## Repository state

- Repo: `https://github.com/jermur788/CCF`
- Coordination anchor: `/media/jer/Files/CCF-Primary` (not used for this task's edits)
- Feature worktree: `/media/jer/Files/CCF-2d-worktrees/multi-2d-sitka-pass5-feature-20261210`
- Feature branch: `feat/multi-2d-sitka-pass5-assets-v1`
- Base commit: `74e90a7b08ce3b9ace7552dbe4fcae6874e1191f`
- `origin/main`: `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched)
- Worktree status at creation: clean, detached-free, branch at base.

## Workshop source (read-only)

Root: `/media/jer/Videos/ZX20-Backup-20261207/data/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202/`

- `reports/SITKA-PASS5-REPORT.md` read; status `OWNER APPROVED + LOCKED` (2026-12-10).
- `exports/asset-manifest.json` read; `sitkaPass5` present and locked.
- All nine interactive Sitka GLBs checked against `exports/SHA256SUMS.txt`: 9/9 OK.
- Masters (~500k tri) identified and excluded from ingestion.
- No workshop file was written, moved, or deleted.

## Toolchain actually verified

The packet's assumed paths do not exist on this machine. Verified equivalents:

- `$HOME/.dotnet/dotnet` absent. `dotnet` resolves to `/usr/bin/dotnet`; under the lab `global.json`
  (`8.0.133`, `rollForward: latestPatch`) `dotnet --version` reports `8.0.133`. SDK `10.0.114` is also
  installed but is not selected.
- `$HOME/.local/node/bin` absent. Real Linux `node` v26.15.0 is at
  `/home/jer/.local/share/vite-plus/js_runtime/node/26.15.0/bin/node`; `process.platform=linux`,
  `process.arch=x64`. It is not Windows `node.exe`.
- `.p0ref` copied read-only from
  `/media/jer/Files/CCF-Integration-2d-sim/Tools/MultiRackSitkaP1Lab/.p0ref/` into the feature worktree:
  - `SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`
  - `provenance.txt` SHA-256 `556317ad2e471698c133c598280364ac6d12e2a69975ca7a93445b57da701324`
  - files mode 444, directory mode 555; `build-p0-core-ref.sh` not run.

## Baseline checks at base (before builder)

- `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release`: **Build succeeded, 0 warnings, 0 errors** (21.7 s).
- `node build/2d-gate/module-graph.mjs`: **PASS — 41 modules**, acyclic, all reachable, 1 module script tag.
- `node tests/view25d-slice/test-realistic-trees.mjs`: **PASS — 23 assertions** (old derived 718-tri Sitka LOD2).

## Notes / risks for the builder

- Pass 5 LOD2 is the workshop 120-triangle impostor (`M_SitkaImpostor*`, MASK, double-sided, no authored
  cutoff). The old packer deliberately derived a 718-triangle LOD2 from LOD1; that path must be replaced.
- The impostor atlases are three distinct PNGs; embed each once.
- Current readiness couples TREES textures into CORE, which would hide the V2 deadwood while Pass 5 textures
  decode. The packet requires deadwood to keep drawing; decouple readiness.
- Current LOD on-screen margin uses engine crown radius + 1 m; Pass 5 impostor planes extend farther, so the
  early-pop guard needs widening and a targeted test.
- The edge form's `+X` open side must face outward toward open space/racks with subtle natural yaw variation.
- Use **racks** in player-facing copy; never include the owner's personal name.
