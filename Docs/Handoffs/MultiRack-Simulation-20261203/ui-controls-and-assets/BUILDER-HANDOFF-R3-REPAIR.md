# Builder handoff: Habitat-to-Fell repair after the R3 review

- **Branch:** `feat/multi-2d-ui-controls-and-floor-assets-v1`
- **Repair base:** `eb1ee11f9b19de6ae6597001ecac11dcc53fdd06`, the commit R3 reviewed
- **Fix commit:** `c6e34562da022023d6d75be6c95ad30556b1597c`. This handoff is the commit after it.
- **Review answered:** `NEON-INDEPENDENT-REVIEW-R3.md` (on `b06a4c06`): R3-1 and R3-2
- **Status:** built and gated by the builder. Not independently reviewed. Not merged.

## What changed

The changes are in `src/Ui/multi/commands.js`, `panels/fell-draft.js` and `api.js`, plus a one-line comment in `store.js`.

- **R3-1 (replacement woodland).** Right before the Fell is sent, the page checks that it still shows the woodland the player confirmed. Identity means the session plus the source domain, experiment, manifest hash and area IDs. Nothing awaits between that check and building the request. `addSequence(..., { fence })` sends the Fell with a fence for that woodland, not with whatever `currentFence()` returns by then. If a replacement woodland answered the post-unmark rack read, the page sends **nothing**: no Fell and no mark. It shows "Fell order not sent … nothing was changed or marked in the woodland now shown". The restore also aborts when the Fell refusal reply's fence belongs to another woodland.
- **R3-2 (rack reads fail twice in a row).** When the read after the unmark fails, the Fell carries the fence from the unmark's own authoritative reply (`fenceOfView(payload.view)`).
  - If the Fell is queued but the next read also fails, the page says the Fell was added and offers a re-read.
  - If the Fell gets a known refusal and the read after it fails, the restore uses the refusal reply's fence (same woodland, checked).
  - If the restore gets no answer, the page now locks with an unknown-outcome notice. Before, it claimed the restore had failed.
- **Unchanged:** the separate lost-reply path, where a Fell or unmark gets no confirmed result and commands lock until a re-read.
- `addSequence` records `replyFence` and `frameCurrent` on its result. With no `options` it behaves as before.

## Regressions (real host, `tests/view25d-management-graphics/drive-ui-controls.mjs`)

| Case | Interleaving | At `eb1ee11` (new driver, unfixed UI) | At `c6e34562` |
|---|---|---|---|
| UC-07e (R3-1) | A same-recipe, same-seed woodland is started **before** the first post-unmark `GET api/multi/stand` answers. The test checks the replacement's revision, source, orders and designations against its creation response. | **FAIL**: `pending/add` sent, and the replacement gained a pending Fell | PASS: only `habitat/unmark` sent; the replacement is byte-identical to its creation response |
| UC-07f (R3-2) | One woodland. Every rack read returns 504 from the unmark reply on (≥2 consecutive failures); mutations still answer. | **FAIL**: Fell refused stale and restore refused; the tree ended with no designation and no Fell | PASS: Fell queued with the unmark reply fence; engine shows a pending Fell |
| UC-07g (R3-2, known refusal) | As UC-07f, plus a second client moves the fence before the page's Fell (`PlayerPlanStateStale`). | **FAIL**: designation not restored | PASS: designation restored with the refusal reply fence; the other client's order is still pending |

UC-07, UC-07b, UC-07b-T4, UC-07c and UC-07d still pass.

## Gates (final run on `c6e34562`, worktree clean before and after)

Evidence: `/home/jer/.ccf-orch/evidence/habitat-fell-r3-fix-20261204/final/` (`summary.txt`, one log per row). The base-check evidence is in `…/base-eb1ee11-newdriver/`. Toolchain: SDK 8.0.134 (`~/.dotnet`), node v26.14.0, Playwright Chromium 1255. The `.p0ref` sha256 is `9a99f781…34b3`, and P0 was not rebuilt.

| # | Command (from `Tools/MultiRackSitkaP1Lab`) | Result |
|---|---|---|
| 1 | `dotnet build MultiRackSitkaP1Lab.sln -c Release --no-incremental` | 0 warnings, 0 errors |
| 2 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| 3 | `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` | **395/395**. All 31 hash/fingerprint/anchor lines (including the frozen digests and anchors 10–11) are byte-identical to the qualified `31db36a7` run. The only differing lines are two thread-race counters (PS-01, MA-W10 "won"/"atomic reads"). |
| 4 | Corridors build + `SitkaP1.Corridors.Tests.dll` | 0/0; **75/75**, fingerprint `0fa9079a1b5ec936` |
| 5 | `node build/2d-gate/module-graph.mjs` | PASS, 31 modules, acyclic |
| 6a | Debug build + `run-mg-linux.sh` (1920x1080, 1280x720) | **OVERALL PASS 209/0**: MG 47/0 and 46/0; selection 26/0 and 25/0; **UI controls 30/0 at each viewport** (was 27, plus UC-07e/f/g); UC-13 at each viewport: 0 console errors, 0 failed/404/external requests, 0 CSP violations |
| 6b | `node tests/view25d-management-graphics/test-mg-units.mjs` | 118 assertions PASS |
| 6d | `test-asset-geometry.mjs` / `test-asset-log-orientation.mjs` | 38 / 7 PASS |
| 6f | `tests/woodland-inspection-part2-api.sh` | 139/0 |

File fence: `git diff eb1ee11 HEAD` is empty for `src/Core`, `Assets`, `Packages`, `ProjectSettings` and `Docs/Project`.

## Limitations

- On a development run at 1280x720 under host load (~4.9), UC-11 (the overhead snap, which this repair does not touch) read 89.65° against its 89.9° threshold. It passed at the base, and at both viewports in the final run. Treat it as a load-dependent timing flake.
- `pack-ground.py --check` and `run-view25d-assets-linux.sh` were not re-run, because no asset or geometry code changed.
- Not tested: Unity, hardware-GPU browsers, Firefox and Edge. Two edge paths have no automated test: the unknown-outcome restore lock (the restore reply is lost), and the "no fence of the confirmed woodland known" notice.
