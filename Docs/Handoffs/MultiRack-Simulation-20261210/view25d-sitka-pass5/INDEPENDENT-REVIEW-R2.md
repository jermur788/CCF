# Independent delta review of Sitka Spruce Pass 5 — Bounded Repair 1

INTEGRATION DECISION: APPROVED

| Review record | Value |
|---|---|
| Reviewed feature branch | `feat/multi-2d-sitka-pass5-assets-v1` |
| Reviewed HEAD | `b1bca731be944a30c965a6a2029845658caca7cc` |
| Parent rejected for B1 | `f16f2b7f6d2c1689c6b2bc6dd3fd781f40252ba2` |
| Base and integration target | `origin/integration/2d-sim` at `74e90a7b08ce3b9ace7552dbe4fcae6874e1191f` |
| Review branch | `review/multi-2d-sitka-pass5-assets-v1-r2` |
| Context commit | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Independent reviewer | GPT-6.2 Sol, Codex, high reasoning effort |
| Repair builder | Claude Opus 5.5, claudeAgent |
| External evidence directory | `/media/jer/Files/CCF/Verification/view25d-sitka-pass5-r2.TsLyX5tQ/` |

## B1 closure

- **Texture dependency.** The V2 runtime resolves trunk-side primitives to the V2 bark material and cut faces to the cut-end material. The group unions the material texture keys across the V2 stump, snag and fallen-log models. Inspecting the material bindings in the mounted scene found exactly `asset:cut-end`, `asset:sitka-spruce-bark` and `asset:sitka-spruce-bark-normal`, each with an attached image once ready. The group shares CORE's image cache and settles independently. Releasing just those three images while holding the other 14 CORE images and all 11 TREES images yielded six V2 batches. [Material bindings](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L2385) · [Material resolution](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L2504) · [Key derivation](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L2544) · [Group loading](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L2622)
- **First mounted frame.** With all images parked, the scene had zero visible procedural or V2 Sitka deadwood batches, zero drawn stumps, snags and logs, `deadwoodPending = 3`, and zero asset rebuilds. The stump and snag proxies were invisible and cast no shadows. Independent raycasts through the proxies resolved the expected IDs `MA-DW-F1` and `MA-DW-D1`. The log had no batch. The direct stand fixture in U11 also reported three pending records and zero drawn deadwood. [Pending draw branches](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L6583) · [Pick proxy visibility](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L7772) · [Proxy batches](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L7914) · [Counts](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L8352) · [Mounted fixture](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-sitka-pass5.mjs#L575) · [Direct stand fixture](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-workshop-readiness.mjs#L85)
- **Ground held or failed.** With `sitka-rack-roughness` held, CORE and TREES stayed pending while one V2 stump, one V2 snag and one V2 log appeared in six visible batches. Failing that image produced `embedded texture sitka-rack-roughness failed to decode` on CORE. Sitka deadwood stayed ready with the same counts and zero procedural batches. Releasing TREES later brought in the living Pass 5 models. The adapter tracks deadwood state in the scene key and rebuilds on settlement. [Scene key](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L566) · [Readiness callback](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1825) · [Mounted transitions](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-sitka-pass5.mjs#L580)
- **V2 deadwood failure.** Holding the V2 Sitka bark left its deadwood pending and hidden. Failing it changed the species group to `failed` and recorded `embedded texture sitka-spruce-bark failed to decode` in `assets.v2Deadwood["sitka-spruce"].error`. The fixture then drew one procedural stump, one snag and one fallen log with zero V2 batches and zero pending records. Oak and beech stayed ready. [Failure state](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L2639) · [Diagnostics](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L2845) · [Failure fixture](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-sitka-pass5.mjs#L606)
- **Workshop precedence.** The workshop branch is evaluated before V2 or procedural selection. With the workshop pack ready, the mounted fixture reported one workshop stump, one workshop snag and one workshop log, with zero V2 instances and zero procedural batches. [Stump selection](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L6798) · [Snag selection](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L6860) · [Log selection](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L7230) · [Mounted workshop fixture](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-sitka-pass5.mjs#L597)

### Negative control on the exact parent

Running the repaired U27 unchanged against the parent exited 1 after the original 27 checks preceding the new section. The first new assertion attempted to read the absent `assets.v2Deadwood` diagnostic. A separate probe then bypassed that assertion and traversed the scene handed to the mocked renderer on both revisions.

| Mounted state with TREES pending | Parent `f16f2b7f` | Repair `b1bca731` |
|---|---|---|
| Cold first frame | 5 visible procedural batches, 0 V2 | 0 visible procedural batches, 0 V2, 3 pending objects |
| One ground image held | 5 visible procedural batches, 0 V2 | 0 visible procedural batches, 6 V2 |
| Same ground image failed | 5 visible procedural batches, 0 V2 | 0 visible procedural batches, 6 V2 |

The five parent batches were `deadwood-branch`, `fallen-log`, `snag`, `stump-body` and `stump-cap`. The parent would fail the visible-batch assertions independently of the missing diagnostic. See `negative-full-u27.log` and `negative-visible-meshes.log`.

## Findings

**Blocking.** None. B1 closes on the exact repaired HEAD.

**Non-blocking.** Two runtime overview comments and the original handoff's §5 still describe V2 deadwood as waiting on CORE. The repair-specific handoff and implementation describe the current behavior. The prior review's broad crown-picking coverage and aggregate readiness timing observations remain open. [Readiness overview](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L2555) · [Mount overview](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1743) · [Repair handoff](BUILD-HANDOFF.md#repair-1-b1-sitka-deadwood-gates-on-its-own-v2-textures)

**Notes.**

- **Oak and beech scope.** I accept the per-species generalisation as bounded presentation consistency without separate owner sign-off. Their deadwood now stays hidden while their own textures are pending and can display V2 sooner if CORE is held or fails on an unrelated image. This changes their visible loading and error behavior. The asset models, engine records, pick contract and workshop precedence are preserved. A mixed fixture with one stump, snag and log per species showed nine pending objects at cold mount. Oak and beech then each drew six V2 batches while Sitka stayed pending. Failing V2 Sitka bark subsequently produced just one procedural stump, snag and log, and both broadleaf species retained their six V2 batches. See `mixed-species.log`. [Shared render-state rule](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L6577)
- **U11 expectation.** The previous all-images-held assertion required the procedural cold-mount flash. The updated assertion requires zero procedural batches and three pending records, including the fixture's oak snag. The original workshop-pending and shelter assertions still run, and the same test requires every workshop category to appear after release. The other U11 cases continue to verify workshop failure isolation and disposal. All 15 assertions pass. [U11 cold and warm assertions](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-workshop-readiness.mjs#L81)
- **Existing presentation behavior.** U27 still draws all three Pass 5 forms. It measures 16 edge trees with maximum deviation 12.97° and a 25.0° spread, keeps LOD0 on three partial-pan fixtures and reaches LOD2 in the offscreen control. Its CPU picking check resolves the drawn tier, and its Crown Transparency check restores the impostor cutoff to 0.45. U21, U24 and U25 retain the 1–5 badges, camera controls and Stand Inspector fly-in and restoration coverage. [Edge fixture](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-sitka-pass5.mjs#L282) · [LOD guard](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-sitka-pass5.mjs#L342) · [Picking and tier](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-sitka-pass5.mjs#L415) · [Crown Transparency](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-sitka-pass5.mjs#L440) · [Inspection preparation](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1500)
- **Scope and inputs.** The repair touches exactly six files. They are `geometry.js`, `adapter.js`, `test-sitka-pass5.mjs`, `test-workshop-readiness.mjs`, `BUILD-HANDOFF.md` and `routing-ledger.jsonl`. All 17 paths in the full candidate match the packet fence. The frozen reference, source Core, `wwwroot`, `surround.js`, Unity assets, package settings, project settings and `Docs/Project` are outside the diff. The repair adds no player-facing copy. The packet's terminology is “racks,” and I found no owner personal name in the repair content or commit subject. A file-operation trace of the reviewer packer showed only read access to workshop inputs. Earlier builder activity in the workshop was outside this review's observation.

## Independent checks

Ran in `Tools/MultiRackSitkaP1Lab` using `/usr/bin/dotnet` SDK **8.0.133** under the lab's `global.json`, Python in isolated mode with bytecode writes disabled, and Linux x64 Node **v26.15.0** at `/home/jer/.local/share/vite-plus/js_runtime/node/26.15.0/bin/node`. Build artifacts and control snapshots stayed in the external evidence directory.

| Command or check | Exact result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --artifacts-path <evidence>/dotnet --disable-build-servers` | PASS, 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 41 modules, acyclic, all reachable, 1 module script tag |
| `python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --workshop <packet workshop root> --check` | PASS, 10/10 checks, including 7/7 non-TREES block pins. Ran under `strace -f -e trace=%file` |
| Direct Git payload and workshop comparison | All 8/8 blocks and their intervening bytes are identical to the repair parent. ASSET, GROUND, PINE, HEDGEROW, HEDGEBANK, DEADWOOD and REGEN are 7/7 byte-identical to base and their pins. TREES is 17,226,582 bytes with SHA-256 `25f3255fd2c8a73bf3b0e46d33b573e7ad0db217450add6f399c00ee39af4da4`. REGEN is last. 9/9 GLBs match the packet and workshop checksums |
| `node tests/view25d-slice/test-realistic-trees.mjs` | PASS, 25 assertions |
| `node tests/view25d-slice/test-sitka-pass5.mjs` | PASS, 38 assertions, including all 8 B1 assertions |
| `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <evidence>/slice` | PASS, 27 passed, 0 failed. U11 15, U21 22, U24 48, U25 84 and U27 38 assertions passed |
| `node tests/crop-turntable/turntable.test.mjs` | PASS, 47 checks |
| `git diff --check`, `git diff --check f16f2b7f..HEAD` and `git diff --check 74e90a7b..HEAD` | Clean |
| `sha256sum .p0ref/SitkaLab.Core.dll .p0ref/provenance.txt` | DLL `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, provenance `556317ad2e471698c133c598280364ac6d12e2a69975ca7a93445b57da701324`. Both equal their pre-run values |
| Protected remote refs | `main` at `bdeb6a324acaf4129c10fb0846faac8b64974360` and `integration/2d-sim` at `74e90a7b08ce3b9ace7552dbe4fcae6874e1191f`. Feature branch at `b1bca731be944a30c965a6a2029845658caca7cc` |
| Processes and ports | No review browser, lab server or build-server process remained. Existing compiler PID 85665 was present before the review build and preserved. Protected ports 33767, 43649 and 46593 showed no listeners before or after the gates |

## Remaining verification

No live browser or GPU render ran. Browser cold-load timing, GPU frame time, overdraw and VRAM remain unmeasured. The actual Coillte colour, canopy solidity and mipmap edges, tint readability, impostor transitions, broadleaf cold-load appearance, visible picking coverage and fly-in visuals still need a live visual check. The packet waives the legacy CDP drivers, the 2D self-test and full gate, Core.Tests, Phase1Save.Tests and Unity. The known legacy suite failures from the initial review were outside this rerun. Dashboard synchronization remains unverified. The review handoff and ledger are the scoped coordination records.

```text
INTEGRATION DECISION
Status: APPROVED
Gate: G2 acceptance for B1 and preservation of the Sitka Pass 5 packet, G3 integrity of the U11 and U27 assertions
Reviewed branch: feat/multi-2d-sitka-pass5-assets-v1
Reviewed HEAD: b1bca731be944a30c965a6a2029845658caca7cc
Context commit: 9d69b0eaee81f1d222ff6c139ecb2ab885afde1d
Reasons:
- Exact-parent controls reproduced B1 across all three mounted states. The repair passes the first-frame, independent texture readiness, ground failure, V2 texture failure and workshop precedence checks.
- All required checks passed. Payloads, reference hashes and file fences were verified. The U11 assertion enforces the intended pending behavior.
Required fixes / remaining gates:
- No repair required for this packet. G4 remains with the authorized integrator.
Integration target: origin/integration/2d-sim
Post-integration verification:
- Verify the integrated HEAD and run the applicable integration gates. Live browser, GPU and visual checks remain open as described above.
```
