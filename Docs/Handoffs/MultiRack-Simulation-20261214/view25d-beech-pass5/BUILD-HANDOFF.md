# European beech Pass 5 — 2.5D stand view wiring — build handoff

**Task:** `view25d-beech-pass5-20261214` (lane `Tools/MultiRackSitkaP1Lab`)
**Status:** Bounded repair 1 of 1 on feature branch. Fresh independent review pending. No merge authorised.
**Branch:** `feat/multi-2d-beech-pass5-assets-20261214` (pushed; not merged, no PR)
**Base:** `11d7467fe5ff89c5af345b418d0a4a2e293ddc67` (= `origin/integration/2d-sim` at start; `origin/main`
`bdeb6a324acaf4129c10fb0846faac8b64974360` untouched)
**Implementation commit:** `d3a93dcfb40cbcd923c437052fc69e865f3e8958` (this handoff, the routing ledger and the small evidence set are
a docs-only commit on top; the final feature HEAD is reported by the builder in its reply and in the ledger's last record)

## Routing / provenance

| | Model | Effort |
|---|---|---|
| Requested (packet) | Claude Opus 5.5 | high |
| Selected (coordinator) | Claude Opus 5.5 | high |
| Resolved (host) | `claude-opus-5-5` (Claude Code harness, provider claudeAgent) | high (`CLAUDE_EFFORT=high` observed in-session) |
| Executed (this builder) | `claude-opus-5-5` | high |

* Coordinator thread: `thread:delegated-task:command%3Amcp%3Ab8b799f1-9b14-40f2-9386-c0a8f0cad158%3Adelegate-task%3A81bd58b5-40be-4a08-b8f8-a371e4dcd5c8`
  (Claude Opus 5.5, medium; the parent dispatcher is transport only).
* Builder thread (observed `T3CODE_THREAD_ID`):
  `thread:delegated-task:command%3Amcp%3Abd836cac-c69c-4331-bef8-6989928139ae%3Adelegate-task%3Ad66430a2-bef3-4046-a5ab-5a2f2c520bb9`.
* No sub-agents were started. Commits use the neutral repository identity.

Paths below are repository-relative. `<workshop>` = `../CCF-Workshops/european-beech-pass5-browser` (read only);
`<p4-workshop>` = `CCF-Asset-Workshop/European-Beech-Pass4-20261212` (read only); `<evidence>` = the builder's durable
verification folder on the Files volume (outside the repository).

## What changed

| File | Change |
|---|---|
| `src/Ui/multi/map/view25d/assets/pack-trees.py` | Beech pass profiles: **Pass 5 (default)** and the **Pass 4 R6 fallback** (`--beech-pass 4`, R6 code paths kept unchanged). P5: pins for 2 GLBs + 4 PNGs + manifest, `check_beech_p5_manifest`, `beech_p5_images`, `measure_beech_p5_form`, external glTF image URIs resolved from pinned workshop files (`parse_tree_glb`), P5 provenance section + `europeanBeechPass4Fallback`; `CARRY_SHA256_BEECH` {4: `b8ede77f…`, 5: `df2ade1f…`} |
| `…/view25d/assets/trees-provenance.json` | Regenerated (`europeanBeechPass5`, `europeanBeechPass4Fallback`; `europeanBeechPass4` section only in fallback builds) |
| `…/view25d/geometry.js` | **Generated TREES block only** (beech portion). Zero code-line changes; every other byte identical to base |
| `…/view25d/assets/README.md` | Beech section rewritten for Pass 5 + fallback |
| `tests/view25d-slice/test-beech-pass5.mjs` | New U29 (git rename of `test-beech-pass4-r6.mjs`), 29 assertions |
| `tests/view25d-slice/run-view25d-slice-linux.sh` | U29 entry / header |
| `tests/view25d-slice/test-realistic-trees.mjs`, `test-sitka-pass6.mjs`, `test-oak-pass4.mjs`, `test-scots-pine-assets.mjs` | Beech P5 references / tris / digests / labels |
| `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | Beech P5 reference height / source pin (the envelope guard itself is unchanged and now FAILS — open issue 1) |

Not changed: `surround.js`, `adapter.js`, `turntable.js`, `tree-manifest.js`, all geometry.js code, Core, Core.Tests, wwwroot,
Unity (Assets / Packages / ProjectSettings), `Docs/Project`, roadmap, `.p0ref`.

## Behaviour

* Keys unchanged: `beech:mature|dominant|suppressed:0` = woodland form (`exports/european-beech-woodland-pass5.glb`),
  `beech:open:0` = exposed open-grown form (`exports/european-beech-open-pass5.glb`); one tier-0 model each, every zoom.
* Each form = 2 batches: `Trunk` (`Silver bark`: stem **and all branches**, OPAQUE, normal 1.0) and `Crown` (`Summer sprays`,
  MASK **0.45**, double-sided, spray normal map 1.0). UVs, normals and baked float `COLOR_0` kept (`vertexColors: true`).
  Same two runtime materials (`asset-beech-realistic-bark`, `asset-beech-foliage`) as before — no engine/material/light change.
* Display references (only these changed; engine `heightM`, `dbhCm`, `crownRadiusM`, `crownBaseM` stay authoritative through the
  unchanged `treeTransforms`):

  | Form | heightM | dbhM | crownBaseM | crownRadiusM |
  |---|---:|---:|---:|---:|
  | woodland | 12.1 (manifest boundsM max Y) | 0.427 (Trunk section at 1.3 m) | 5.284 (p02 spray-centre height) | 3.5 (manifest (X+Z)/4) |
  | open-grown | 11.7 | 0.634 | 3.837 | 5.5 |

* Form rule (oak exposed-boundary rule), picking, Crown Transparency, Work Plan tints, Stand Inspection and diagnostics paths are
  unchanged; diagnostics now report `draws: 'pass5'`, `pass: 5`, `revision: null`.
* Textures: the four shared PNGs are read and embedded **once** for the species (1k bark + normal, 2k sprays + normal;
  7,248,034 bytes; P4 was 8,295,486). No per-GLB duplication.

## Workshop checksums (read only)

`cd <workshop>/exports && sha256sum -c SHA256SUMS.txt` → **7/7 OK** before packing (and before the final check run). Pins:
woodland `02b182ce…2bb2` (1,068,564 B), open `540b2791…0ae4` (1,607,416 B), textures `0c5d595e…`, `db91a05f…`, `dbdc4375…`,
`f3f3a95b…`, manifest `4c70e10f…9344`. Nothing outside `exports/` was read by the packer (reports read by the builder for
context only). Workshop never written.

## Gates (run from `Tools/MultiRackSitkaP1Lab`; Python `python3 -I -B`; native Linux Node v26.15.0 with `NODE_OPTIONS=--no-warnings`; .NET SDK 8.0.133 via `global.json`)

| # | Command | Result |
|---|---|---|
| 1a | `python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --beech-workshop <workshop> --check` | exit 0, **13/13 CHECK PASS** (beech rebuilt reproducibly; Sitka `0b741722…` and oak `6d23f997…` digests unchanged; TREES block + provenance reproducible; ASSET, GROUND, PINE, HEDGEROW, HEDGEBANK, DEADWOOD, REGEN blocks byte-identical to their pins; block order) |
| 1b | `python3 -I -B …/pack-trees.py --check` (carry all) | exit 0, 13/13 PASS |
| 1c | P4 fallback, in a scratch copy of `view25d/` holding the **base** geometry.js + trees-provenance.json: `pack-trees.py --beech-pass 4 --check` and `--beech-pass 4 --beech-workshop <p4-workshop> --check` | both exit 0, 13/13 PASS, TREES block sha `f608761f…2cf2` = base (byte-for-byte) |
| 1d | Byte audit of geometry.js base vs candidate (scratch script) | code before/after TREES identical; 7 other blocks identical; 8 Sitka/oak texture data-URI lines identical; only the 4 beech textures changed |
| 2 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **0 Warning(s), 0 Error(s)** |
| 3 | `NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs` (default heap) | **MODULE-GRAPH PASS: 46 modules, acyclic, 1 module script tag** |
| 4 | `SKIP_DRIVE=1 NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh <evidence>/G4-slice` | **OVERALL: PASS (30 passed, 0 failed)**; U18 29, U27 19, U28 24, **U29 29**, U30 17 assertions. (Before test updates: 26/30 — U18/U27/U28/U29 failed only on beech pins.) |
| 5 | Headless Chromium, `/multi?unlock=builder`, mixed stand (Forest Maker CustomSplit 60×48 m, 3 racks, 40 y, 650 st/ha, oak 20 % / beech 20 %, seed 20261202; 28 living beech: 20 woodland + 8 open-grown) at **1920×1080 and 1280×720**, base and candidate, host GPU (ANGLE GL, GTX 980M) | All 4 runs exit 0: **0 console / page errors, 0 WebGL errors, no page-wide overflow (X or Y)** at normal, 2× zoom, Overhead (real `T` key, overhead flag true), Stand Inspection (real crown pick + `I` key) and inspection close-up (`+`×4). Picked beech R1-35 reports tier 0, woodland form, source `exports/european-beech-woodland-pass5.glb` |
| 6 | `git diff --name-only 11d7467f..HEAD`, `git diff --check`, `sha256sum .p0ref/SitkaLab.Core.dll`, privacy grep | see Fence / privacy below |

Initial results before repair 1: `tests/view25d-hedgerows/test-hedgerow-deblob.mjs` 44 PASS; `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs`
**FAIL** (open issue 1); `tests/view25d-tidy/test-tree-manifest.mjs` **FAIL** (pins `beech.pass === 4`, `revision === 'R6'`;
outside this lane's write fence — open issue 3).

### Skipped by owner packet

Core.Tests, Phase1Save.Tests, `selftest.sh`, full `2d-gate.sh`, Unity — **SKIPPED**. The slice driver (`drive-view25d-slice.mjs`) was
not run (SKIP_DRIVE=1 per packet); browser checks used a scratch CDP capture harness (not committed).

## Metrics vs base 11d7467f (same harness, same stand, host GPU, frame = median of 8 synced frames via `benchmarkFrames`)

GPU bytes are live WebGL uploads counted by an instrumentation hook (buffers: live `bufferData` bytes; textures: level-0 RGBA8
bytes × 4/3 for mipmapped textures).

| View (1920×1080) | Frame ms base → cand | Draw calls | Triangles | Geometry (buffer) bytes | Texture bytes |
|---|---|---|---|---|---|
| Normal | 18.1 → 16.5 (−1.6) | 93 → 88 (−5) | 7,485,023 → 7,040,967 (−444,056) | 14,289,237 → 13,477,622 (−811,615) | 293,601,284 → 260,046,852 (−33,554,432) |
| 2× zoom | 24.5 → 23.4 (−1.1) | 91 → 86 (−5) | 7,484,423 → 7,040,367 | same as normal | same as normal |
| Overhead (T) | 18.8 → 18.5 (−0.3) | 93 → 88 | 7,485,023 → 7,040,967 | same | same |
| Stand Inspection | 18.0 → 16.4 (−1.6) | 315 → 309 (−6) | 6,317,496 → 5,919,588 | 14,594,261 → 13,781,810 (−812,451) | 326,778,884 → 293,224,452 (−33,554,432) |

| View (1280×720) | Frame ms base → cand | Draw calls | Triangles |
|---|---|---|---|
| Normal | 19.5 → 15.3 | 93 → 88 | −444,056 |
| 2× zoom | 16.2 → 16.4 | 91 → 86 | −444,056 |
| Overhead (T) | 15.2 → 15.2 | 93 → 88 | −444,056 |
| Stand Inspection | 13.0 → 13.5 | 319 → 313 | −397,908 |

Renderer `geometries` 84 → 82, `textures` 29 → 29. Frame-time differences are within run-to-run noise on this host (single run each);
the structural deltas (−1 batch per beech form, −23.9 % woodland / −34.1 % open triangles per tree, 2k → 1k bark maps) are exact.
Payload: `geometry.js` 72,333,074 → 70,260,043 B; TREES block 44,381,999 → 42,308,968 B (sha `a6199bae…45bc`); blob 6,965,932 → 6,463,120 B.

## Visual check (rendered, candidate)

Evidence (committed, small): `evidence/cand-{1-normal,2-zoom2x,3-overhead-T,4-stand-inspection,5-inspection-closeup}-1280x720.jpg`,
`evidence/base-5-inspection-closeup-1280x720.jpg`, and the four `*-metrics-*.json`. Full 1920×1080 set on `<evidence>/browser/`.

* Observed: pale, smooth silver-grey beech stems clearly distinct from Sitka and oak; lighter summer sprays; ascending forks
  visible below the crown on several trees; beech crowns read narrower than P4 (visible radius now equals engine crown radius).
* Not resolvable at these zooms: individual 0.45 oval leaf cut-outs and fine fork detail. The 0.45 two-sided cut-out is verified
  on the live material state in U29 (alphaTest 0.45, DoubleSide, restored after the Crown Transparency toggle), not by eye.
* Owner visual review is still required (the workshop report itself records the owner gate as open).

## P4 fallback

The owner-locked Pass 4 R6 pair is preserved as an explicit, reproducible fallback: its pins, measured references, manifest checks
and provenance text remain in `pack-trees.py`; `pack-trees.py --beech-pass 4 --beech-workshop <p4-workshop>` rebuilds it under
content pin `b8ede77f…3bc35`, and against base `11d7467f`'s geometry.js / trees-provenance.json `--check` reproduces that TREES
block byte for byte (gate 1c). `trees-provenance.json europeanBeechPass4Fallback` records pins, content pin, commit and command.
The runtime fallback loader is unchanged: a TREES texture failure falls back to the V2 living beech (U29 F, `draws: 'v2-fallback'`).

## Fence, privacy, pinned dll

* `git diff --name-only 11d7467f..HEAD`: only `src/Ui/multi/map/view25d/assets/{README.md,pack-trees.py,trees-provenance.json}`,
  `src/Ui/multi/map/view25d/geometry.js` (payload only), `tests/view25d-slice/**`, `tests/view25d-hedgerows/**` and
  `Docs/Handoffs/MultiRack-Simulation-20261214/view25d-beech-pass5/**` → **PASS** (zero edits to surround.js, src/Core,
  tests/Core.Tests, wwwroot, Assets, Packages, ProjectSettings, Docs/Project, roadmap, .p0ref).
* `git diff --check 11d7467f..HEAD` → clean.
* `.p0ref/SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after (untracked;
  `build-p0-core-ref.sh` never run).
* Privacy: grep of the committed diff (excluding base64 payload lines) and of the evidence JSON for host-path prefixes (home, media, mnt,
  Users directories) and account names → 0 matches; provenance uses the relative workshop path.
* Ports: servers bound ephemeral ports (e.g. 38159, 46333); 33767 / 43649 / 46593 never used; every server / browser stopped.

## Initial findings at 904bb8a0 (superseded by repair 1 below)

1. **Hedgerow beech branches exceed the surround clearance envelope (regression, not fixed — needs a decision).** Pass 5 keeps all
   wood in `Trunk`; the hedgerow layer narrows only the `Crown` (sprays) by `hedgerowCrownFitXZ` (0.591 / 0.616 / 0.620), so the
   branches reach **0.3005 × h** against an envelope of **0.2165–0.2270 × h** (at 23 m: 6.91 m vs 4.98 m).
   `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` (not a required gate) fails on exactly this; I did not weaken it.
   Fix options (outside this packet's runtime-code scope): narrow the beech `Trunk` XZ with the same fit in the hedgerow layer
   (geometry.js), widen the envelope in the surround lane, or re-export P5 with branches in `Crown`.
2. **Branch vs spray scaling in the stand.** With wood in `Trunk`, branches scale by `D/d` (horizontal) and `H/h` (vertical) while
   sprays scale by `R/r` and span `B..H`. On the 28 live beeches: horizontal branch/spray ratio median **0.87** (woodland,
   range 0.80–0.96) and **0.92** (open, 0.85–1.01), i.e. sprays reach up to ~20 % beyond branch tips; vertical offset not sampled
   (crown base not exposed to the page). Not visibly broken in the captures; flagged by the workshop report itself. Owner review.
3. `tests/view25d-tidy/test-tree-manifest.mjs` pins beech Pass 4 R6 (`pass === 4`, `revision === 'R6'`, `passLabel === 'pass4'`) and
   now fails; `tests/view25d-tidy/**` is outside this write fence. One-line pin update needed in a tidy lane.
4. Stale comments in `geometry.js` code still say "Pass 4 R6" (and "2 cm" beech burial; P5 is 5 cm). Left untouched because the
   fence allowed only the geometry.js payload. Cosmetic.
5. Woodland crown reach is slightly asymmetric (+X 3.71 m / −X 3.29 m); U29 tolerance widened from 10 % to 15 %.
6. Workshop report status reads "Owner review candidate / decision pending"; the integration approval is recorded from the task
   packet (`BEECH_P5_INTEGRATION`). No independent review yet; frame times are single-run telemetry on one host GPU.

## Bounded repair 1 of 1

The independent review at `d6987755887ce791c12ecf6a3ffd4b9a77f93efb` returned NEEDS CHANGES on
`904bb8a03c30c74472d2ed4cc4fe71b6d2704357`. The owner approved two exceptions for hedgerow beech wood fitting
and the Pass 5 manifest test. The changes also cover the requested beech comments and regression checks.

| Role | Requested | Selected | Resolved | Executed |
|---|---|---|---|---|
| Repair | GPT-6.3 Astra medium | Codex GPT-6.3 Astra medium | gpt-6.3-astra medium | gpt-6.3-astra medium |

Repair thread `322bb3b6-bc6d-42b0-892f-4db9ec8c0df8`. The reviewer will record the separate Gemini 4 Neon high run on the review branch.

- Hedgerow beech Trunk now uses the same horizontal fit as Crown. This narrows the stem as well as the branches.
  The height, ground contact, stand growth transforms, layout and clearance limits remain unchanged.
- The manifest checks Pass 5, null revision, both forms, their four reference dimensions and 21,710 / 31,422 triangles.
- U29 measures every vertex after instancing at two heights and distances for each of the three hedgerow models.
  All six wood and spray matrix pairs matched. Zero breaches. At the 23 m reference height the maximum wood
  radii are 4.087, 4.259 and 4.284 m against 4.98, 5.19 and 5.22 m limits. Running the new test against the old
  renderer in memory failed on the first wood and spray matrix comparison as expected.
- The stand test samples woodland and open forms at 6 m and 32 m with different stem diameters, crown bases
  and radii. Within the live crown, maximum branch reach divided by maximum spray reach ranged from 0.613 to
  0.909 across 16 quarters. The 0.5 to 1.1 guard detects gross radial drift. It cannot certify individual twig
  contact or all possible engine dimensions. The browser images and timings above predate this repair.
- Workshop checksums passed 7/7. The packer rebuilt beech and passed 13/13 checks. The entire generated payload
  from the first ASSET marker through EOF matches the pre-repair file byte for byte
  (SHA-256 `ae91173bfdd34b8c68cfcf258625cba35341a7fcd2a7513b8164b0ce9934f47f`).
- Release build on SDK 8.0.133 produced zero warnings and errors. The default-heap graph passed with 46 modules,
  no cycles and one module script. Hedgerow clearance passed 35/35, deblob 44/44 and tree manifest 22/22.
- The Linux slice runner with SKIP_DRIVE=1 passed 30/30 suites including 30 U29 assertions. The pinned DLL hash,
  privacy scan, changed paths and whitespace checks passed.

## Next step

Fresh independent re-review on the docs-only review branch. Stop before merging to either protected branch.
