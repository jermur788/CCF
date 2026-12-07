# 2.5D Sitka Crown Separation — Lean Single-Pass Return Summary

Date: 2026-12-07
Task: `multi-2d-25d-sitka-crown-separation-v1`
Routing decision: `dec-20261207-crownsep-01` (portable-fallback ledger; Runtime routing service unavailable)
Coordinator: DeepSeek V4.1 Flash (coordination only)
Builder: Codex GPT-6.2 Sol, `reasoningEffort=medium`, `serviceTier=default`
Independent review: WAIVED by the owner's lean token-saving directive

## 1. Commit identity

| Item | Value |
|---|---|
| Protected `origin/main` (unchanged) | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Base `origin/integration/2d-sim` | `bafb07485a15027d6cfc118a5575c20d01ba71a6` (newer than the packet fallback `7278510…`; Playtest Fixes Lane 1+2 already combined) |
| Worker commit / feature HEAD at handoff | `5ff8efca8c254248b7a71913a9d7dee59a7c448a` |
| Branch | `feat/multi-2d-25d-sitka-crown-separation-v1` |
| Remote | https://github.com/jermur788/CCF/tree/feat/multi-2d-25d-sitka-crown-separation-v1 |
| Worker trailer | `Executed-By: codex/gpt-6.2-sol (reasoningEffort=medium)` |

Pushed successfully; **not merged** (stop-before-merge honoured).

## 2. What changed (display only)

**Deterministic ID-only variation.** New exported pure helper `crownDisplayVariation(treeId)` in `view25d/geometry.js` derives all samples from `visualHash(treeId)` with independent seeds (no `Math.random`, no engine RNG). Values are stable across re-renders, camera moves, LOD changes, selection and year advance:

- brightness multiplier `0.88–1.12` (±12 %), green channel = value;
- opposing red/blue hue multipliers `1 ± hue`, `|hue| ≤ 0.04` (±4 %), so crowns drift between cool blue-grey spruce and warm sunlit green without oversaturation;
- lean angle `±π/90` (±2°) about a per-tree horizontal axis;
- reciprocal crown-axis scales `0.95238–1.05` (product exactly 1, so the footprint area is preserved).

**Scope of application.** The Sitka tint replaces the old jitter for `sitka-spruce`; other species keep their existing tints. The lean and area-preserving crown axes apply to every asset-tree species (Sitka, oak, beech, Scots pine), because they share the asset instance-transform path; the packet's visual target (neighbouring Sitka crowns) is fully covered.

**Micro-variation, engine-faithful.** The visible asset trunk and crown share one quaternion (yaw × lean); the trunk rotates about its foot at the exact engine `(x, z)` and drawn ground Y, and the crown base is offset along that same tilted stem axis, so trunk and crown stay attached. Engine `H`, `D`, `R`, `B` remain the scale inputs; local crown radii stay within ±5 % per axis with area preserved. Invisible procedural pick proxies, overlays, occluders, canopy marks, rings and badges stay upright and unchanged (visual lean ≤2° versus pick proxy is documented and tested).

**State styling preserved.** Bark keeps grayscale instance shading; PendingFell `[1.32, 1.08, 0.52]` and ApprovedFell `[0.70, 0.92, 1.35]` overrides are exact (variation discarded); focal lift (`SELECTION_FOCAL_SHADE`), competitor warm-mute and dim multipliers still compose as before. Standing deadwood, snags, stumps and logs are untouched.

**Canopy contrast.** `view25d/adapter.js`: sun `2.1 → 2.45`, hemisphere `1.35 → 1.10`, cool fill `0.30 → 0.22`; PCF shadow map, bias, normal bias and radius unchanged. Sun-to-ambient ratio rises ~1.99× to ~2.23× (2.45/1.10 vs 2.1/1.35), strengthening lit-tier vs shaded-side separation while retaining shaded detail.

No new meshes, materials, textures, draw calls, CSP or module-graph changes; `src/Core/**`, `multi.html`, `multi.css`, `panels/**`, `tutorial/**`, `dialogs/**`, `store.js` and `main.js` untouched.

## 3. Diff and workspace state

`git diff --stat bafb0748..HEAD`:

```text
 .../src/Ui/multi/map/view25d/adapter.js            |   9 +-
 .../src/Ui/multi/map/view25d/geometry.js           |  55 +++++--
 .../tests/view25d-assets/assert-tree-transform.mjs |  40 +++++
 .../tests/view25d-assets/test-asset-geometry.mjs   | 181 ++++++++++++---------
 .../view25d-management-graphics/test-mg-units.mjs  |   7 +-
 .../tests/view25d-slice/test-realistic-trees.mjs   |  24 +--
 .../tests/view25d-slice/test-scots-pine-assets.mjs |  30 +---
 .../tests/view25d-slice/test-scots-pine-picking.mjs|   9 +-
 8 files changed, 211 insertions(+), 144 deletions(-)
```

Fence check: every changed path is under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/**` or `Tools/MultiRackSitkaP1Lab/tests/**`. `git status --short --untracked-files=all` is empty apart from this handoff directory (committed by the coordinator after the worker stopped).

## 4. Verification (run independently by the coordinator at `5ff8efca`)

Evidence log: `Tools/MultiRackSitkaP1Lab/src/Ui/bin/crown-separation-verification/reconcile-verified.log` (git-ignored; sha256 `836083dfcad606957a5f924269ed44b74671ab81794d98299606d5f92d7f7565`).

| Gate | Result |
|---|---|
| `.NET 8` UI Release build | PASS — `Build succeeded. 0 Warning(s) 0 Error(s)` |
| Module graph | PASS — `39 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `test-realistic-trees.mjs` | PASS — `REALISTIC-TREES PASS: 23 assertions` |
| `test-scots-pine-assets.mjs` | PASS — `SCOTS-PINE-ASSETS PASS: 32 assertions` |
| `test-scots-pine-picking.mjs` | PASS — `SCOTS-PINE-PICKING PASS: 13 assertions` |
| `test-mg-units.mjs` | FAIL (exit 1) — 3 of 119; **identical failures and values at base `bafb0748`** |
| `test-asset-geometry.mjs` | FAIL (exit 1) — pre-existing fallback assertion; **identical failure at base** |

Pre-existing failures reproduced in a detached `bafb0748` worktree (`/tmp/ccf-base-crownsep`):

- `GR-U01` ground block / `ground-provenance.json` hash;
- `asset crowns … never rise above H (worst 1.7e+0 m)` — identical 1.7 m at base and head;
- `UC-U10` T-shortcut guard placement;
- asset-geometry: `Sitka/oak/beech report the asset render path; Scots pine, … keep the procedural fallback`.

The new crown checks in `test-asset-geometry.mjs` pass before that pre-existing assertion: local `H/B/DBH` fidelity, crown attachment, ≤2° lean, footprint area, 4096-ID bounded/repeatable means, selection/year stability, exact felling tints. `test-mg-units` SP-U04 now compares each crown's selection lift against its own base (necessary once per-tree tint varies) and still requires ≥1.3× relative step-down. The Scots pine picking fixture ray was retargeted to the leaned branch and still asserts bark-hit plus upright-proxy miss.

## 5. Toolchain, model and ports

- `.NET` SDK 8 (`8.0.133/8.0.134` via `/home/jer/.dotnet`); never SDK 10.
- Real Linux node: `/home/jer/.local/node/bin/node` (ELF x86-64, v26.13.1). `/home/jer/.local/bin/node` is a Windows `node.exe` symlink and must not be used for ESM tests.
- `.p0ref/SitkaLab.Core.dll` = pinned `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, copied from the authorised qualified copy per the lab README; P0 was not rebuilt in the final run.
- Model/effort: requested, resolved and receipted `codex_3 / gpt-6.2-sol`, `reasoningEffort=medium`; executed identity `UNKNOWN` (no independent run-identity observation).
- Protected ports `33767`, `43649`, `46593`: no listeners before and after.

## 6. Residual risk / not tested

- **No rendered visual review.** The lean packet explicitly skips the browser screenshot matrix, so crown separation and shaded-floor legibility are verified only by measured display parameters, transform/colour tests and light values. A later rendered pass may still want to retune the ±12 % value spread or the 2.45/1.10 light ratio.
- Two fast suites retain pre-existing failures unrelated to this change; full green requires a separate repair task on the integration tip.
- Frame-rate impact of the extra per-tree matrix/colour math was not measured; cost is linear and adds no draw calls.
- Visual lean (≤2°) makes the visible asset diverge from its upright invisible pick proxy by design; picking tests cover the Scots pine path, while V2 species continue to pick through their proxies as before.
