# INDEPENDENT REVIEW — European Beech Pass 2 in the 2.5D Stand View

| Field | Value |
|---|---|
| Reviewer | Gemini 4 Neon (thought level: High; independent read-only review thread) |
| Reviewer conversation / parent thread | `2672a35a-4ef9-4138-837f-401591cc083e` (dispatched from `f09716ba-701e-480d-b0eb-834ad49ed905`) |
| Reviewed branch | `feat/multi-2d-beech-pass2-assets-v1` |
| Reviewed HEAD | `11c64442934cd898506ceea59c7ea98b3421b3c2` (code `039b83ac84503969370f6f2cbfa63a191161c5d5`, handoff+ledger `d275fc9e19e700ee452ce8c2ab0ee52de9439011`, Repair 1 ledger redaction `11c64442934cd898506ceea59c7ea98b3421b3c2`) |
| Base / Context commit | `66d0efe3a234ea62125fb4d5253810961e58eb07` (`origin/integration/2d-sim`; PACKET ONLY task) |
| Protected refs (verified untouched) | `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360`; `origin/integration/2d-sim` = `66d0efe3a234ea62125fb4d5253810961e58eb07` |
| Review branch | `review/multi-2d-beech-pass2-assets-v1` (read-only on code, tests, assets; only this review document added) |
| Workshop root (read-only) | `<WORKSHOP_ROOT>` (`European-Beech-Pass2-LOCKED`, `LOCKED-PASS2.json` = `OWNER APPROVED + LOCKED (Pass 2)`) |
| External evidence archive | `<EVIDENCE_ROOT>/` |
| `.p0ref/SitkaLab.Core.dll` SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged) |

---

## 1. Executive Summary

Independent inspection, static/binary provenance auditing, full non-browser test execution (candidate and base `66d0efe3`), 3D world-space geometry probes, and six independent mutation kills confirm that `feat/multi-2d-beech-pass2-assets-v1` at `11c64442934cd898506ceea59c7ea98b3421b3c2` meets all static, structural, geometric, diagnostic, guard, and hygiene acceptance criteria for European Beech Pass 2 wiring.

- **Findings:** **0 BLOCKER**, **0 MAJOR**, **3 MINOR**, **1 NIT**.
- **Owner-judgement items:**
  - **Hedgerow beech crown narrowing (`crownFitXZ` = `0.7735 / 0.8061 / 0.8108`):** rated **MINOR (acceptable disclosed deviation)** — faithful to both the `interior`-form rule and the read-only `surround.js` clearance envelope (`0.217–0.227 x h`), with zero effect on stand trees.
  - **Extraction-rack strip probe (`[0.5, 5.5]` m):** rated **MINOR** — correctly keeps shared boundaries and `<= 5 m` extraction-rack strips `interior` without changing oak's single `0.5 m` probe, with minor discrete-probe edge cases in `(5.0, 5.5]` m gaps, ultra-narrow `< 5 m` neighbours, and concave inner corners.
  - **Leaf normal map (`beech-foliage-normal`):** properly packed once from the four locked textures and attached only to stand `asset-beech-foliage` (scale `1.0`); `hedgerow-beech-foliage` omits it (rated **MINOR** documentation/parity gap).
- **Remaining gate before release:** owner live browser playtest (visual look, underside brightness, edge orientation, leaf normal shading, and narrowed hedgerow beech crowns).

---

## 2. Commands Run, Exact Counts, and Evidence Digests

Toolchain verified independently (`<EVIDENCE_ROOT>/env.txt`, sha256 `da302d2542d266f3`):
- Linux Node: `v22.22.1` (`NODE_OPTIONS=--no-warnings`)
- .NET SDK: `8.0.134` (`global.json` pins `8.0.133`, `latestPatch`)
- Python: `3.14.4` (`python3 -I -B`)

| Check | Exact Command (from `Tools/MultiRackSitkaP1Lab`) | Result / Exact Count | Evidence File & SHA-256 Prefix |
|---|---|---|---|
| Workshop checksums before & after | `(cd <WORKSHOP_ROOT>/exports && sha256sum -c SHA256SUMS.txt)` + 73-file mtime/size snapshot | **17/17 OK** before & after; manifest `27be661c…dfb29`; 73 files byte/mtime identical | `workshop-sha256-before.txt` `7ecf075638199a30` / `workshop-sha256-after.txt` `7ecf075638199a30` |
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:UseSharedCompilation=false --disable-build-servers` | **PASS** — **0 warnings, 0 errors** | `build-release.log` `d8dfb398d1ff17ec` |
| Module graph | `node build/2d-gate/module-graph.mjs <EVIDENCE_ROOT>/module-graph.json` | **PASS** — **41 modules**, acyclic, all reachable from `main.js`, 1 module script tag | `module-graph.log` `b7986feb74a19765` |
| Packer reproducibility check | `python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --beech-workshop <WORKSHOP_ROOT> --check` | **PASS** — TREES reproducible (`9eafefa0…4357`, `21,253,312` B), provenance matches, Sitka/oak carry pin `bf04f900…7215` matched, 7 other blocks byte-identical, block order OK | `pack-trees-check.log` `67101ed56dea5f6e` |
| 2.5D slice runner (`SKIP_DRIVE=1`) | `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <EVIDENCE_ROOT>/slice-out` | **OVERALL PASS — 29/29 suites** (`U01`–`U28` counts 100% identical to base `66d0efe3`; `U29` = **29 assertions**) | `slice-runner.log` `d509805ab5f26485` |
| U29 `test-beech-pass2.mjs` | `node tests/view25d-slice/test-beech-pass2.mjs` | **PASS — 29 assertions** | `suite-beech-pass2.log` `409ec2b8c193a173` |
| U18 `test-realistic-trees.mjs` | `node tests/view25d-slice/test-realistic-trees.mjs` | **PASS — 25 assertions** (matches base) | `suite-realistic-trees.log` `3a9503630232b6aa` |
| U27 `test-sitka-pass5.mjs` | `node tests/view25d-slice/test-sitka-pass5.mjs` | **PASS — 38 assertions** (matches base) | `suite-sitka-pass5.log` `965b602ee293e6e0` |
| U28 `test-oak-pass2.mjs` | `node tests/view25d-slice/test-oak-pass2.mjs` | **PASS — 27 assertions** (matches base) | `suite-oak-pass2.log` `87445628360c2732` |
| Hedgerow hawthorn/oak/beech | `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | **PASS — 35 assertions** | `suite-hedgerow-main.log` `ddb2afb5c6a2459a` |
| Hedgerow deblob | `node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | **PASS — 44 assertions** | `suite-hedgerow-deblob.log` `8915cbf04da29a49` |
| Crop turntable | `node tests/crop-turntable/turntable.test.mjs` | **PASS — 48 checks** | `suite-turntable.log` `2995d5e75759fcd2` |
| Inspect Stand clarity | `node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | **PASS — 42 checks** | `suite-inspect-stand-clarity.log` `b21fb25a24a0e56b` |
| Known base failures (base vs candidate) | `test-asset-geometry.mjs`, `test-asset-log-orientation.mjs`, `test-mg-units.mjs` on candidate & throwaway `git clone --shared` of `66d0efe3` | All 3 fail on both base and candidate; `asset-log-orientation` and `mg-units` (**4/119**) output byte-identical; `asset-geometry` fails on the exact same stale assertion (only 1 prior PASS line prints updated beech scale factors) | `cand-fail-*.log`, `base-fail-*.log` |
| Independent block + Sitka/oak + GLB provenance audit | Python git-object & raw GLB parser | 7 non-TREES blocks identical; 21 Sitka/oak models + 210 views (`2,677,590` B) + 11 mats + 11 tex identical; all 9 beech GLBs & 4 textures match workshop byte-for-byte | `block-hashes-independent.txt` `12856fee2c2416b6`; `independent-provenance-audit.txt` `556b1c9f11f9d1e5` |
| Independent 3D geometry / normal-map probes | Node script against candidate `geometry.js` | All 4 cardinal + 35° rotated (CW & CCW) edge crowns project 2.20–2.91x further outward than inward; gap sweep & normal-map probes recorded | `independent-probes.txt` `d921c51e1c028795` |
| Independent mutations (throwaway clone) | 6 mutations (M1–M6) outside worktree | **6/6 KILLED** (yaw sign, yaw 180°, 10% beech scale, oak ref corrupt, hedgerow open on U29 & hedgerow suite) | `mut-M*.log` |

### Exact Slice Runner Unit Breakdown (`U01`–`U29`, `SKIP_DRIVE=1`)

All 28 base units (`U01`–`U28`) reproduced identical pass counts on both base `66d0efe3` and candidate `11c64442`:
- `U01` 31, `U02` 8 finite + 5 non-finite + sloped normal, `U03` 32, `U04` 13, `U05` 17, `U06` 27, `U07` 9, `U08` 35, `U09` 35, `U10` 27, `U11` 15, `U12` 9, `U13` 27, `U14` 136, `U15` 150, `U16` 41, `U17` 24, `U18` 25, `U19` 19, `U20` 26, `U21` 22, `U22` 18, `U23` 15, `U24` 48, `U25` 84, `U26` 205, `U27` 38, `U28` 27, **`U29` 29** (new).

### Other `pack-*.py --check` Status

The remaining packer scripts in `src/Ui/multi/map/view25d/assets/` (`pack-assets.py`, `pack-ground.py`, `pack-pine.py`, `pack-hedgerow.py`, `pack-hedgebank.py`, `pack-deadwood.py`, `pack-regen.py`, `pack-paths.py`) require external workshop/zip archives not present on this host and were **NOT TESTED**. Substitute verification directly from git objects (`66d0efe3` vs `HEAD`) proved all 7 non-TREES generated blocks are byte-identical to base and to their committed provenance pins, and `U08` (35) and `U13` (27) pass.

---

## 3. Claim-by-Claim Verification Table

| # | Builder / Packet Claim | Verdict | Independent Verification Evidence |
|---|---|---|---|
| (a) | Release build 0 warnings, 0 errors | **PASS** | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release`: `0 Warning(s)`, `0 Error(s)` |
| (b) | `module-graph.mjs` PASS, 41 modules | **PASS** | `MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag` |
| (c) | `pack-trees.py --check` PASS; TREES `18,792,705` B `b466e11e…` -> `21,253,312` B `9eafefa0…`; other 7 blocks byte-identical; 21 Sitka+oak models unchanged | **PASS** | Verified independently from git objects (`git show 66d0efe3` vs `HEAD`) AND `pack-trees.py --check`. All 7 non-TREES blocks identical; all 21 Sitka+oak models, 210 blob views (`2,677,590` B), 11 materials, 11 textures, and `sitka`/`oak` meta sections byte-identical |
| (d) | Slice runner `SKIP_DRIVE=1` 29/29 (`U29` 29); `U01`–`U28` match base; hedgerow 35, deblob 44, turntable 48, Inspect Stand clarity 42 | **PASS** | Independently reproduced all exact counts on candidate and `U01`–`U28` on base `66d0efe3` |
| (e) | 8 deliberate builder mutations caught by `U29` | **PASS** (verified via 6 independent reviewer mutations) | Ran 6 independent mutations (M1–M6: yaw sign, inward yaw, 10% scale error, oak ref corruption, hedgerow open on U29 & hedgerow suite) in a throwaway clone: **6/6 KILLED** |
| (f) | Known base failures only: `test-asset-geometry`, `test-asset-log-orientation`, 4/119 `test-mg-units` | **PASS** | Independently run on base `66d0efe3` and candidate `11c64442`: identical exit codes and identical failure assertions (see Nit R4 for the 1 updated beech scale PASS line in `test-asset-geometry`) |
| (g) | Sitka+oak carried over byte-for-byte under `SITKA_OAK_CARRY_SHA256`; beech built from locked workshop | **PASS** (`--workshop` rebuild **NOT TESTED**) | Verified `SITKA_OAK_CARRY_SHA256 = bf04f900…7215` checks carried data on load and post-build; `--workshop` full-rebuild path cannot be exercised on this host (pilot workshop absent) |
| (h) | `git diff --check` clean, file fence clean, zero account-name paths, "racks" wording, no CDN URLs | **PASS** | `git diff --check` clean; 15 changed files all inside fence (0 forbidden files touched); 0 account-name hits in commit messages/code/comments/JSON/tests/docs/ledger (60 broad-regex hits in `geometry.js` are 100% coincidental base64 fragments); 0 added `http(s)://` URLs; no new "lanes"/"areas" player copy |
| F2 | Beech provenance, triangles (LOD1 `<= 3,400`), no master/extra files, 4 textures deduped once | **PASS** | Parsed all 9 raw GLBs independently: interior `10800 / 3190 / 862`, edge `10800 / 3190 / 862`, open `10740 / 3176 / 850` (all LOD1 `<= 3,400`, all within manifest budgets); packed geometry matches raw GLBs within `<= 0.0001 m` quantisation; 0 master/pilot files; all 4 textures match workshop & all 9 GLBs byte-for-byte, embedded once |
| F3 | Reference dimensions match manifest masters; engine-driven scaling only; zero forestry math in JS | **PASS** | Verified exact match to `asset-manifest.json` `files[].measured` (`19.998/0.4291/6.641/4.536`, `19.774/0.43/5.06/4.853`, `17.526/0.43/2.284/7.616`); `assetTreeTransforms` unchanged; zero forestry math added |
| F4 | Exposed-boundary form rule & edge rotation (`+X` outward) on cardinal and rotated/odd racks | **PASS** (with Minor R1) | 3D vertex projection probe confirms `+X` lobe projects `2.20–2.91x` further outward than inward on all 4 cardinal sides and 35°-rotated CW/CCW racks; shared boundaries & 4 m strips (including 35°-rotated) stay `interior`; oak unchanged. Minor edge cases documented in R1 |
| F5 | Hedgerow beech keeps `interior` form and fits `surround.js` envelope without editing `surround.js` | **PASS** (with Minor R2) | Confirmed `interior` LOD2 reaches `5.5974 m / 19.998 m = 0.2799 x h` vs `surround.js` `0.2165 / 0.2257 / 0.2270 x h`; `crownFitXZ` (`0.7735 / 0.8061 / 0.8108`) narrows only hedgerow beech crowns; stand beech & oak untouched. Accepted as disclosed deviation (R2) |
| F6 | Leaf normal map (`beech-foliage-normal`) per packet, bound once, no cross-species bleed | **PASS** (with Minor R3) | Bound to `asset-beech-foliage` (scale `1.0`, linear), absent on Sitka & oak foliage. Note R3: `hedgerow-beech-foliage` omits `normalMap` |
| F7/F9 | Guards (LOD2 early-pop, cold-mount deadwood, diagnostics/fallback, picking, Stand Inspector, Floor Light/Sun Shafts, 1–5 badges, camera), lighting & matte beech green untouched | **PASS** (visual look **NOT TESTED**) | All guards genuinely exercised by `U29` + existing suites (`U04`, `U21`, `U22`, `U24`, `U25`, `inspect-stand-clarity`, `turntable`); zero lighting/colour path edits in code diff |

---

## 4. Findings (Verified Facts, Assumptions, and Proposals)

### R1 — MINOR: Discrete exposure-probe and concave-corner edge cases in `rackExposedEdges` / `beechGrowthFormAt`
- **Evidence (verified facts):**
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js` (`BEECH_EXPOSURE_PROBES_M = [0.5, 5.5]`, `rackExposedEdges`, `beechGrowthFormAt`, lines ~4402–4500).
  - Independent probe `<EVIDENCE_ROOT>/independent-probes.txt` (sha256 `d921c51e1c028795`):
    1. Gap sweep across `[0, 7.0]` m shows gaps of `5.1–5.5 m` still classify beech as `interior` (because the second probe at `5.5 m` lands inside or on the boundary of the neighbour rack), even though `CorridorKindRules.ExtractionRackMaxWidthM` is `5.0 m`; exposure starts at `> 5.5 m`.
    2. A `2 m` gap beside a `3 m`-wide neighbour rack (`x = 22..25`) classifies beech as `edge` because `0.5 m` lands in the gap and `5.5 m` overshoots past the far edge of the narrow neighbour.
    3. On an L-shaped concave polygon, a tree at a re-entrant inner corner (`(18.5, 18.5)`, surrounded by woodland on 270° and open on 90°) receives `open` because both notch edges are within `bandM` with normals 90° apart (`dot = 0 < 0.5`).
- **Assumptions:** Demo 1 racks are convex rectangles/trapezoids `16–20 m` wide whose internal extraction racks are `<= 5 m` (drawn over shared polygons), so none of these synthetic edge cases triggers in Demo 1.
- **Failure scenario:** If a future scenario introduces a `5.2–5.5 m` non-extraction gap (treated as interior), a sliver rack `< 5 m` wide across a `2 m` gap (treated as exposed), or a concave L-shaped rack with trees near an inner notch (given `open` instead of `edge`/`interior`).
- **Suggested fix (proposal, non-blocking):** Optional follow-up if concave or narrow-sliver racks are ever introduced: sample `[0.5, 2.75, 5.15]` (or ray-distance to neighbour polygons `<= 5.05 m`) and distinguish convex vs concave corners using polygon interior turn sign before assigning `open`.

### R2 — MINOR (Owner-Judgement Item — Accepted Disclosed Deviation): Horizontal crown narrowing (`crownFitXZ`) on hedgerow beeches
- **Evidence (verified facts):**
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js:134-136` (read-only) pins `SURROUND_HEDGEROW_MODELS['beech-01/-02/-03']` to `crownEnvelopeM = 4.98 / 5.19 / 5.22` at `refHeightM = 23.0` (`0.2165 / 0.2257 / 0.2270 x h`).
  - Independent raw-GLB measurement confirms Beech Pass 2 `interior` LOD2 reaches `5.5974 m` at `19.998 m` (`0.2799 x h`, or `6.4376 m` at `23 m`), exceeding the surround envelope by `1.22–1.46 m` at reference height (`~1.0–1.2 m` at drawn heights).
  - `geometry.js` (`HEDGEROW_MODEL_MAP`, `hedgerowCrownFitXZ`, `buildHedgerowTreesLayer`) keeps hedgerow beeches on the `interior` form and narrows ONLY hedgerow beech `Crown` matrices horizontally by `0.7735 / 0.8061 / 0.8108`; trunks, stand beeches, and oak/hawthorn are untouched.
  - `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs:143` pins `crownEnvelopeRatio === spec.crownEnvelopeM / spec.refHeightM`, preventing silent drift.
- **Failure scenario:** Hedgerow beech crowns in the background countryside appear ~19–23% narrower horizontally than natural interior beech proportions until the surround lane widens `SURROUND_HEDGEROW_MODELS`.
- **Reviewer judgement & suggested fix (proposal):** **Acceptable disclosed deviation, non-blocking.** With `surround.js` frozen by the file fence, this is the minimal faithful way to satisfy both the `interior`-form requirement and `innerClearanceM = 1.0 m` without mutating forbidden files or weakening clearance checks. Deferred cleanly to the surround polish lane: widen `SURROUND_HEDGEROW_MODELS['beech-01/-02/-03'].crownEnvelopeM` to `~6.45 m` (at `refHeightM = 23`) and update `HEDGEROW_MODEL_MAP.crownEnvelopeRatio` so `crownFitXZ` naturally becomes `1.0`. Owner should visually confirm the temporary narrowed proportions during live playtest.

### R3 — MINOR: `hedgerow-beech-foliage` omits `beech-foliage-normal` (minor parity / handoff wording mismatch)
- **Evidence (verified facts):**
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:3115-3126`: `cloneSpeciesMaterials` copies `bMat.normalMap` and `bMat.normalScale` onto `hedgerow-<sp>-bark`, but does not copy `fMat.normalMap` or `fMat.normalScale` onto `hedgerow-<sp>-foliage`.
  - Independent `MockImage` probe (`<EVIDENCE_ROOT>/independent-probes.txt`, Probe 4) confirmed `asset-beech-foliage.normalMap = asset:trees:beech-foliage-normal` (`scale = 1`), whereas `hedgerow-beech-foliage.normalMap = null`.
  - `BUILD-HANDOFF.md:117-118` states all four beech textures `"are shared by every form, LOD and tree, and the beech hedgerow reuse"` (in fact hedgerow beech shares 3 of the 4: bark, bark normal, foliage albedo).
- **Failure scenario:** Distant countryside hedgerow beech crowns shade without the leaf normal map while stand beech crowns use it; low visual impact because hedgerow trees are background misted scenery, and zero runtime error.
- **Suggested fix (proposal, non-blocking):** Either pass `normalMap: fMat ? fMat.normalMap : null` (and `if (fMat && fMat.normalScale) foliage.normalScale = fMat.normalScale.clone()`) in `cloneSpeciesMaterials` in a future tidy-up, or note in documentation that hedgerow foliage omits normal maps like hawthorn/oak.

### R4 — NIT: Unexercised `--workshop` full-rebuild path & `test-asset-geometry` stdout PASS-line note
- **Evidence (verified facts):**
  - `pack-trees.py` full-rebuild mode (`--workshop`) could not be run on this host because the Realistic-Tree-Pilot workshop is absent (honestly disclosed by the builder in `BUILD-HANDOFF.md` §5.1).
  - In `tests/view25d-assets/test-asset-geometry.mjs`, the failure assertion is identical to base `66d0efe3`, while one earlier PASS diagnostic line prints beech's updated Pass 2 reference scale factors (`0.419,0.550,0.419` vs pilot `0.450,0.478,0.450`).
- **Suggested fix (proposal):** Exercise `pack-trees.py --workshop ... --beech-workshop ... --check` whenever a host with both workshops is next used.

---

## 5. Not Tested / Out of Scope for This Review

The following were explicitly forbidden or unavailable in this review environment and are **NOT TESTED**:
- Any browser rendering, Edge, Chromium/CDP drivers, Playwright, screenshots, or GPU FPS / draw-call profiling.
- Visual quality of beech Pass 2 in live Three.js lighting (eye-level underside darkness caveat, edge `+X` flank gap, leaf normal map shading, open-grown spread, narrowed hedgerow beech crowns) — **owner live playtest required**.
- Unity Editor / Unity tests.
- `selftest.sh`, full `build/2d-gate.sh`, `Core.Tests`, `Phase1Save.Tests`.
- `pack-trees.py --workshop` full-rebuild path (Realistic-Tree-Pilot workshop absent on host).
- Other `pack-*.py --check` scripts (`pack-assets`, `pack-ground`, `pack-pine`, `pack-hedgerow`, `pack-hedgebank`, `pack-deadwood`, `pack-regen`, `pack-paths`; external inputs absent on host; substitute git-object byte-identity verified).

---

## 6. AgentWorkflow Decision Block

```text
INTEGRATION DECISION
Status: APPROVED
Gate: G2 ACCEPTANCE and G4 INTEGRATION / CANON (static/offline/Node verification scope; browser visual playtest remains a separate owner gate)
Reviewed branch: feat/multi-2d-beech-pass2-assets-v1
Reviewed HEAD: 11c64442934cd898506ceea59c7ea98b3421b3c2
Context commit: 66d0efe3a234ea62125fb4d5253810961e58eb07
Reasons:
- All 7 non-TREES generated blocks and the entire 21-model Sitka Pass 5 + Sessile Oak Pass 2 portion of TREES are independently verified byte-identical to base 66d0efe3 from git objects.
- All 9 owner-locked beech Pass 2 interactive GLBs (LOD1 <= 3,400 tris, all within manifest budgets; zero masters/pilot files) and 4 deduplicated textures match <WORKSHOP_ROOT> byte-for-byte; workshop remained untouched (17/17 SHA256SUMS OK, 73 file mtimes/sizes identical before and after).
- Release build (0 warnings / 0 errors), module-graph (41 modules PASS), pack-trees --check (PASS), 29/29 2.5D slice units (U29 29 PASS, U01-U28 identical to base), hedgerow (35/44), turntable (48), and Inspect Stand clarity (42) all pass independently; known base failures reproduced identically; 6/6 independent reviewer mutations killed.
- 3D vertex probes confirm exact +X outward edge orientation on cardinal and 35-deg rotated CW/CCW racks, interior preservation on shared boundaries and <= 5 m strips, engine-driven scaling without JS forestry math, and clean guards/diagnostics/fallback.
- 0 BLOCKER / 0 MAJOR / 3 MINOR / 1 NIT; hedgerow beech crownFitXZ narrowing is accepted as a minimal, honestly disclosed deviation pending the surround lane.
Required fixes / remaining gates:
- No blocking code fixes required before integration.
- Remaining gate: owner live browser playtest (visual look, leaf normal map, underside brightness, edge orientation, temporary narrowed hedgerow beech crowns).
- Future surround lane follow-up: widen SURROUND_HEDGEROW_MODELS beech crownEnvelopeM (~0.28 x h) and sync HEDGEROW_MODEL_MAP.crownEnvelopeRatio so crownFitXZ returns to 1.0 (R2).
- Optional non-blocking cleanups: R1 (concave/5.1-5.5 m edge cases), R3 (copy leaf normal map to hedgerow-beech-foliage or clarify doc), R4 (exercise --workshop full-rebuild mode on a host with both workshops).
Integration target: origin/integration/2d-sim (NOT integrated)
Integrated HEAD: none
Post-integration verification:
- Not applicable (not integrated; stop before merge per packet).
```

INTEGRATION DECISION: APPROVED
