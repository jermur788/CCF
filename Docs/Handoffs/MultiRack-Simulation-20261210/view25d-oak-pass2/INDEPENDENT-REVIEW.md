# Independent review — Sessile Oak Pass 2 R2 stand-view assets

| Field | Value |
|---|---|
| Reviewer | OpenAI / GPT-6.1 Sol (`gpt-6.1-sol`), high reasoning effort, Codex harness in T3 Code |
| Independence | Separately assigned reviewer; builder was Anthropic / Claude Opus 5.5. No implementation assistance or code changes. |
| Review started, UTC | 2026-12-11T00:44:12Z |
| Checks completed, UTC | 2026-12-11T00:50:31Z |
| Timestamp source | Actual `date -u '+%Y-%m-%dT%H:%M:%SZ'` calls |
| Candidate | `01961e6e4a60b85a35d8c2ccf39b569b7fb1496e` — `origin/feat/multi-2d-oak-pass2-assets-v1` |
| Base | `17025bd3cf5bebcba1926284553d74c98d58a9aa` — `origin/integration/2d-sim` |
| Protected main | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Review branch | `review/multi-2d-oak-pass2-assets-v1`, created from the pinned candidate |
| Scope | Packet conformance, asset integrity, runtime source review and bounded offline verification; G2/G3 review input to the integrator |

INTEGRATION DECISION: NEEDS CHANGES

Findings: **0 blocker / 2 major / 0 minor / 0 nit**. The asset ingestion and regression checks pass, but two form-assignment requirements remain unmet. This is a review result, not an integration or owner visual acceptance.

## Findings

### R1 — Major: internal rack boundaries incorrectly select open-grown oaks

Location: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:4324`, particularly the return at `:4328`; call site `:7103`.

`oakGrowthFormAt` measures distance to every edge of the current rack polygon. The caller supplies only `area.polygon`, so the rule cannot distinguish an exposed stand edge from the boundary between two adjoining wooded racks. It consequently changes interior stand oaks to the open-grown form merely because a management boundary is nearby. Packet requirement 4 calls for interior stand oaks to use the interior form.

I reproduced this through the actual `buildStandScene` with three adjoining 20 × 80 m racks covering x=0..60, z=0..80, all present in `visibleAreas`. An oak at **(39, 40)** in the middle rack, height 22 m, DBH 46 cm, crown base 9 m, radius 4.11 m, draws `growthForm: 'open'`, `variant: 'open'`. It is **21 m from the stand perimeter**, but only 1 m from the internal x=40 boundary. A control at (30, 40) draws interior, and an outer-edge control at (59, 40) draws open. This also matches the repository's connected-woodland model: `src/Core/MultiArea/Scenarios/WorkingMixedForest/WorkingMixedForestPreset.cs:7` describes touching racks with the open ground at the outer perimeter. The displayed central corridor does not make every shared rack boundary an opening.

Required resolution: distinguish actual exposed edges/open rack corridors from shared boundaries inside continuous woodland, preserving the interior form at the latter. Add an adjoining-rack regression case; U28's single-square fixture currently confirms the implementation's distance rule without testing this distinction. No new biological model or JS forestry calculation is needed to distinguish the displayed boundaries.

### R2 — Major: hedgerow reuse still selects the interior form

Location: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:2926`; the new test also pins this deviation at `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs:119`.

`HEDGEROW_MODEL_MAP.oak.variant` remains `'mature'`, which now maps to the R2 **interior** form. Both hedgerow LODs therefore miss the explicit open-grown reuse requirement. I confirmed the selected variant through `primitives.hedgerow.modelFor('oak', 1)` and inspected both source mappings.

The clearance justification is technically sound, as measured below. It explains why simply changing the variant is unsafe; it does not complete the required behavior. Resolve the form/clearance contract within an authorised scope, or obtain an explicit owner/manager amendment accepting the interior hedgerow form. Do not edit the forbidden surround file under this packet. Until that is settled, this is an integration-blocking packet deviation.

## Hedgerow deviation assessment

I measured the decoded LOD1/2 vertices independently, using the layer's actual uniform height scaling. The unchanged surround oak envelope is 6.87 m at its 20 m layout reference height.

| R2 form | Model reference height | Maximum decoded radial reach | Reach at 20 m layout reference | Fits 6.87 m envelope |
|---|---:|---:|---:|---|
| Interior | 22 m | 6.025074 m | 5.477340 m | Yes |
| Open-grown | 18 m | 11.620885 m | 12.912094 m | No |

Thus the builder correctly avoided an immediate clearance regression. The hedgerow suite's replacement of the equal-reference-height assertion with a comparison at the actual layout scale is mathematically correct and keeps the existing conservative envelope bound. However, the candidate deliberately substitutes a different form from the requested one. **The justification holds; the unmet requirement still blocks approval.**

## Checks actually run

Repository was clean at entry and remained code-clean throughout. I fetched origin, created the requested review branch, and checked all three remote pins before review and again before writing this document. Only this review document is a repository write.

Toolchain: `/home/jer/.local/share/vite-plus/js_runtime/node/26.15.0/bin/node` v26.15.0, always with `NODE_OPTIONS=--no-warnings`; `python3 -I -B`. No dotnet build was run. Commands below are relative to `Tools/MultiRackSitkaP1Lab` unless stated otherwise. `NODE` denotes that absolute Node executable, with the environment above.

| Check / command | Actual result |
|---|---|
| `SKIP_DRIVE=1 NODE=<absolute-node> bash tests/view25d-slice/run-view25d-slice-linux.sh /media/jer/Files/CCF/Verification/view25d-oak-pass2-independent-20261211` | **28/28 units PASS, 0 failed**. U28 ran as part of this runner. |
| `$NODE tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | **35/35 named assertions PASS** |
| `$NODE tests/crop-turntable/turntable.test.mjs` | **47/47 checks PASS** |
| `$NODE build/2d-gate/module-graph.mjs` | **41 modules PASS**, acyclic and reachable, 1 module script tag |
| `python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --workshop <read-only-workshop-root> --check` | **10/10 checks PASS**: reproducible TREES, provenance, 7 other blocks, block order |
| `sha256sum -c SHA256SUMS.txt` in the workshop's `exports/` | **40/40 files OK**; checking master hashes does not ingest masters |
| Independent Python byte comparison against `git show 17025bd3:<geometry-path>` | **7/7 other generated blocks byte-identical**: ASSET, GROUND, PINE, HEDGEROW, HEDGEBANK, DEADWOOD, REGEN |
| Independent Node comparison of candidate and actual base `decodeTreesPayload()` results, loading base source through an in-memory Node loader hook | **18/18 Sitka/beech models equal**, including **280/280 primitive arrays** and reference/source/material metadata; no base files written |
| Independent adjoining-rack Node probe through `buildStandScene` and `oakGrowthFormAt` | **4/4 diagnostic assertions passed**: 3 record/rule matches and the interior-seam misclassification reproduced; details in R1 |
| Independent Node hedgerow variant/envelope probe | **2 assertions passed** (seam probe's observed form and hedgerow variant); measured both forms across LOD1/2, results above |
| Independent Python comparison of provenance to base | Sitka Pass 5 section unchanged; **9 Sitka + 9 beech** embedded-model records unchanged |
| `git diff --name-only 17025bd3` plus independent path checks, repository root | **14 changed candidate files, 0 forbidden paths**; no changes to surround, turntable, Core, wwwroot, Unity, package/project settings, canonical project docs or `.p0ref` |
| `git diff --check 17025bd3`, repository root | **PASS**, no whitespace errors |
| Added-text and source review | No new owner personal name or player-facing extraction-corridor terminology violation found. Source uses `owner` for approval attribution. |

The workshop root used was `/media/jer/Videos/ZX20-Backup-20261207/data/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202`, accessed read-only. TREES reproduced as **18,792,705 bytes**, SHA-256 `b466e11e9610fbcdfe542e788d815ef159f76fce81a13bca5a1770918303334a`, from manifest pin `059bc2e17a368f6ce4ba973ba2c9b64ee4c4b395e178a2cf2b2267ca6076b9d5`.

### Slice counts

These are the suites' reported named assertion/check counts, not a count of every nested `assert` call. The 27 numeric summaries total **1,153**; U02 separately reports **8 finite bearings, 5 non-finite defaults and the slope-normal check**, with additional coordinate/geometry assertions. I do not repeat the handoff's ambiguous aggregate of 1,161 assertions.

| Unit | Reported count | Unit | Reported count |
|---|---:|---|---:|
| U01 | 31 | U15 | 150 |
| U02 | 8 bearings + 5 defaults + slope check | U16 | 41 |
| U03 | 32 | U17 | 24 |
| U04 | 13 | U18 | 25 |
| U05 | 17 | U19 | 19 |
| U06 | 27 | U20 | 26 |
| U07 | 9 | U21 | 22 |
| U08 | 35 | U22 | 18 |
| U09 | 35 | U23 | 15 |
| U10 | 27 | U24 | 48 |
| U11 | 15 | U25 | 84 |
| U12 | 9 | U26 | 205 |
| U13 | 27 | U27 | 38 |
| U14 | 136 | U28 | 25 |

Runner evidence: `/media/jer/Files/CCF/Verification/view25d-oak-pass2-independent-20261211/view25d-slice-linux.log`.

### Known failing suites: candidate and base both checked

I ran each candidate suite directly with the Node executable above. I also executed the three original base suites using an in-memory Node loader and `git show 17025bd3:<path>` for modules and their repository file reads. This preserved the checkout, required no server, and independently confirmed the disclosed base failures. Candidate failure signatures also matched the retained builder base logs.

| Suite | Candidate | Actual base control |
|---|---|---|
| `tests/view25d-assets/test-asset-geometry.mjs` | Exit 1 after **18 PASS markers**; fails stale assertion that Scots pine should be procedural | Same first failure after **18 PASS markers** |
| `tests/view25d-assets/test-asset-log-orientation.mjs` | Exit 1 after **3 PASS markers**; null model's `reference` for unsupported pine deadwood | Same first failure after **3 PASS markers** |
| `tests/view25d-management-graphics/test-mg-units.mjs` | **115 PASS / 4 FAIL / 119 assertions**, exit 1 | Same **4/119** failures: GR-U01, crown-height bound (worst 1.7 m), SP-U14, UC-U10 |

These are pre-existing failures, not new findings against this candidate. Their partial execution is not represented as a passing gate.

## Source and test assessment

- Both oak forms use only the six interactive LOD0/1/2 GLBs. The measured R2 p95 radii are 4.11/8.30 m; height, DBH, crown radius and crown base still drive the existing independent trunk/crown transforms. No new forestry equations were added to JS.
- The interior art keys alias one source group, while `sessile-oak:open:<lod>` selects the open form. Five oak textures are embedded once and reused; the deadwood keeps its separate V2 bark/normal/cut-end group.
- `p.alpha === 'MASK' || p.impostor === true` correctly routes the OPAQUE oak shells through the crown material path. Their own shell textures, alphaTest 0.45, double-sided rendering, vertex tint, crown-opacity inclusion and restoration are covered. The hedgerow shell gets a separately owned material sharing the shell texture, without a leaf-atlas substitution.
- The existing drawn-geometry LOD guard and impostor stub code apply to oak. U28 exercises partial edge panning and a high crown base. Deadwood readiness and V2 living fallback are covered, as are active form/LOD/source diagnostics through the mounted adapter.
- Reviewed U03/U06/U18/U27 and hedgerow test diffs. The model/image/material count changes reflect real payload additions, and exact pin/material/readiness checks remain. Obsolete pilot-oak digest pins were removed appropriately; U28 pins the new oak and independently protects Sitka/beech. The hedgerow envelope comparison retains its bound at the correct scale. However, the tests accept the hedgerow deviation and do not cover the shared-boundary defect, so green tests do not establish requirement 4 conformance.
- Inspector fly-in, competitor badges, picking, crown transparency, camera controls and disposal pass their existing offline suites. No forbidden module changes or unrelated edits were found.

## NOT RUN / limits / handoff

- Release build: **NOT RUN**. The fresh checkout has no supplied `.p0ref` reference; I did not copy it or run `build-p0-core-ref.sh`. Builder build logs were inspected as supporting evidence only, not claimed as an independent build.
- Standalone U28 invocation: **NOT RUN separately**; its 25 groups passed through the slice runner.
- Browser/CDP drivers, servers, screenshots, real GPU rendering/performance and owner visual review: **NOT RUN**, per packet. Summer oak/Sitka color distinction, mipmap appearance and tint readability remain visually unverified; source and payload checks alone do not prove their rendered appearance.
- The specifically named “3-Rack Mixed Showcase” was **NOT RUN as a live preset**. The general outer-edge controls pass, but the independent connected-rack fixture reveals R1.
- Unity, `selftest.sh`, full `2d-gate.sh`, Core.Tests and Phase1Save.Tests: **NOT RUN**, per packet.
- Dashboard publication/synchronization: **NOT RUN**; this reviewer is authorised to write only this handoff document. Coordinator must carry the review result into its operational record/dashboard.
- No server or browser was started; protected ports were not used. No code, workshop asset, feature branch, integration branch or main branch was modified. No merge was performed. Integration remains with the assigned integrator after R1/R2 are resolved and the applicable review gates are satisfied.
