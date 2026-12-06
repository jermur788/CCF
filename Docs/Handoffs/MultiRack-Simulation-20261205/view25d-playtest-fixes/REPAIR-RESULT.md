# Repair result, round 1: 2.5D playtest fixes (`view25d-playtest-fixes-20261205`)

- Repairs the independent review `INDEPENDENT-REVIEW-round1-040c9408.md` (NEEDS CHANGES on `040c9408`), all six blocking findings.
- Branch `feat/multi-2d-view25d-playtest-fixes-v1`, previous HEAD `040c9408`, base `2b2dc841`. Builder: Claude Opus 5.5 (author, so no self-review).
- Evidence: `/media/jer/Files/CCF/Verification/view25d-playtest-fixes-20261205/` (`SUMMARY.md`; round-0 artefacts moved to `round0-040c9408/`).
- Same fence; Core, wwwroot, main.js and the parallel lane's files untouched; workshop read-only, fingerprint unchanged.

## Per finding

### B1 (High): competitor click and ring pairing
- **Click routing.** `competitor-badges.js` adds the pure `competitorToggleFor(frame, badges, hit)`, and `adapter.js` uses it in the primary-click handler. A click on a badged competitor of the selected reference now emits the existing `rank-toggle` map intent: rank, `pressed` from the frame draft ids, `disabled` from the engine `blockedReason`.
  - `main.js` already routes that intent to the same `toggleDraft` the Competitors panel and the 2D rank pills use, before any selection handling. The reference therefore stays selected, and a blocked competitor gets the page's own explanation.
  - Clicks keep their normal meaning (select tree or propose point) when there is no report, in Inspect Cell mode, in another rack, on the reference itself, on a non-competitor, or with a stale report.
  - `main.js` is outside the fence and is unchanged.
- **Visibility gate.** Badges now use exactly the MG-03 competitor gate: a selected Crop Tree in the active rack, Select Tree mode, and an engine report targeting it. One badge is drawn per drawn competitor ring or connector. An ordinary reference with a report shows zero badges and zero rings.
- **Tests.**
  - U21 (+4 assertions): 5 badges = 5 rings with the same trees; an ordinary reference shows 0 / 0; the click payloads cover a checked competitor (untick), an unchecked one (tick) and a pending one (disabled); and 8 normal-click cases return null.
  - Driver: P04 now requires exactly ranks `[1,2,3,4,5]`, matching the report's first five and the panel's ranks.
  - New P08: a real 2.5D click on competitor 4 ticks it (badge, ring and panel checkbox all go to draft) and a second click unticks it. The reference stays selected throughout, and `competitorToggle` diagnostics record the intent.
  - New P08b: an ordinary reference with a 5-competitor report shows zero badges and zero rings.

### B2 (High): gravel never enters oblique woodland
- **Routing.** The road leaves the rack end along the rack line, through the opening, to a contour 7 m outside the stand union (`roadContourOffsetM`). From there it drops straight south to the lane only if that drop stays at least the road half-width plus 0.5 m clear of the stand. Otherwise it follows the contour round the outside, shorter direction first, to the first point with a clear drop.
- **Ribbon.** The road is now one mitred strip. Any ribbon vertex that would be inside the union is pulled back along the road to the boundary. This clips the mouth to an oblique woodland edge while keeping the last leg on the rack line.
- **Tests.** U19 adds the reviewer's trapezoid fixture `[[-20,0],[0,40],[40,40],[20,0]]` + `[[0,40],[20,80],[60,80],[40,40]]`. It asserts 0 of 665 road vertices strictly inside, using both the reviewer's union inequality with a 1e-6 m margin and the footprint depth. It also asserts that the mouth comes in along the rack axis to the rack end through the entrance (5 mouth vertices clipped), and that the 58.9 m route starts on the lane.
- **Unchanged layouts.** The rectangular layouts give the same straight or L roads as before; U20 is unchanged and passes.

### B3 (Medium): brash only beside drawn rack runs
- **Change.** `rackBrashRecords` samples positions only along the drawn (clear) rack modules' along-edge intervals and scales its count to their length. Diagnostics report `drawnRunsM`.
- **Test.** U19 adds the reviewer's partial cut: 5 clear modules at Z 0–20 and 5 trunk-blocked at Z 20–40. All 44 brash pieces lie at Z 0.42–18.19 m, none beside the blocked half.

### B4 (High): hardware-GPU pan/orbit evidence
- **Driver switch.** `VIEW25D_ANGLE` (default `swiftshader`) selects the ANGLE backend, documented in both runners.
- **Measurement phase.** The new driver Phase F (`--perf-only 1`) runs on the 0.64 ha D01 preset and on the mixed stand. Each stand gets 12 orbit steps plus 12 pan steps at fit framing, then 12 orbit steps at zoom 2.6, with 3 GPU-synchronised frames per step (`benchmarkFrames` = render + 1-pixel `readPixels`).
  - It records median, p95, max, calls, triangles and the unmasked WebGL renderer string.
  - It uses only hooks that base and HEAD share, so the same driver measured a base-built server (`git archive 2b2dc841`, built outside the repo) and HEAD.
- **Hardware.** Renderer: `ANGLE (NVIDIA Corporation, NVIDIA GeForce GTX 980M/PCIe/SSE2, OpenGL 4.5.0)`, at 1920×1080. Medians and p95 below are in ms; two runs each.

| Stand / framing | Base run 1 | Base run 2 | HEAD run 1 | HEAD run 2 |
|---|---|---|---|---|
| D01 1,344 trees, fit (72 samples) | 2.7 / 14.8 | 2.2 / 3.6 | 2.3 / 9.8 | 2.0 / 3.3 |
| D01 close (36) | 2.8 / 5.5 | 2.7 / 5.6 | 2.9 / 6.0 | 2.8 / 5.8 |
| Mixed, fit (72) | 2.1 / 3.5 | 2.5 / 4.7 | 2.2 / 3.5 | 2.2 / 3.5 |
| Mixed, close (36) | 3.4 / 6.9 | 3.5 / 7.1 | 4.3 / 10.0 | 4.2 / 10.3 |

- **Acceptance:** median ≤ 33.3 ms and p95 ≤ 50 ms. **MET** in every framing; all driver F01 checks pass.
- **Comparison with base:**
  - The 1,344-tree stand matches or beats base. D01 now has 32 draw calls vs 35 and 287k vs 401k triangles.
  - Mixed fit matches base.
  - Mixed close is reproducibly about 0.7–0.9 ms slower in median and about 3 ms in p95. The cause is the denser realistic near-LOD foliage (260k vs 235k triangles at that framing, despite 52 vs 67 calls). It is still 8× / 5× inside the limits.
  - I did not retune the LOD thresholds, which are shared with pine and the existing LOD tests.
- **Software renderer:** on SwiftShader the mixed stand is now back at base speed (888 ms vs 902 ms).

### B5 (Medium): authorized Sitka far LOD
- **Removed.** The derived 718-triangle model and its derivation code are gone.
- **Shipped.** `pack-trees.py` now pins `exports/sitka-spruce-mature-lod2.glb` (SHA-256 `5a6b22f4...89933c`, 22 triangles) and its atlas `textures/sitka/sitka_impostor_albedo.png` (SHA-256 `faf01129...d930c6`). The pinned GLB is the Sitka LOD2, exactly as the packet specifies.
  - The impostor's normalized RGBA `COLOR_0` (alpha verified opaque) is read as RGB. `COLOR_1` helper data is unused.
  - Runtime material `asset-sitka-spruce-impostor`: alpha cut-out 0.5 (the glTF default), double-sided, `COLOR_0` tint, crown instance colour, and in the crown-opacity list.
- **Size and readiness.** The TREES block is now 10,287,783 bytes (SHA-256 `c47562c4...13bdf`) and `--check` reproduces it. The atlas is a new CORE image, so U06 counts 17 CORE images.
- **Tests.** U18 asserts that every LOD slot is the workshop file of that LOD, that the Sitka LOD2 is 22 triangles with the trunk + impostor primitives and the pinned SHA, that there is no `derivedLods`, and that 9 embedded textures match their pins.
- **Owner visual-review notes.** The workshop handoff says the impostor may read weakly from the 48-degree view. Its painted planes span the whole tree, so with an engine crown base above about 37 % of height, the painted lower trunk can sit above the ground while the real Trunk node still meets it.

### B6 (Medium): V2 living-fallback oracle restored
- U03 again checks the V2 living Sitka fallback under a forced TREES decode failure: a fresh module instance with the TREES blob's `atob` failing.
- Expected exactly as before: bark material `asset-sitka-spruce-bark`, `vertexColors` false, `normalScale` 0.7, no colour attribute on any primitive, 11,522 triangles, and the trees state `unavailable`.
- This is in addition to the V2-stump and realistic-model checks; U03 now has 32 assertions.

## Other review items
- **Unit run exit 143.** That is SIGTERM sent from outside; no assertion fails that way. U14, the slowest suite, takes about 17 s and 670 MB, so an external tool timeout or memory limit is the likely cause. This round's gate had one uninterrupted run: U01–U21 21/21 in 73 s, exit 0, no retry (`unit-linux.log`).
- **Bundle delta.** Now computed from Git blob sizes, `git cat-file -s`, from base to HEAD. The value is in `SUMMARY.md`.

## Gates (round 1)
| Gate | Result |
|---|---|
| Release build (SDK 8.0.133) | PASS: 0 warnings, 0 errors |
| Debug build | PASS: 0 warnings, 0 errors |
| `module-graph.mjs` | PASS: 35 modules, acyclic, one module script tag |
| `pack-trees.py --check` | PASS: TREES block and provenance reproducible, block SHA-256 `c47562c4...13bdf` |
| Units (`SKIP_DRIVE=1`), single uninterrupted run | PASS: U01–U21 21/21 in 73 s, exit 0 |
| Full Chromium drive, 1920×1080, screenshots on | 78 passed / 4 failed |
| GPU pan/orbit pass (Phase F, GTX 980M) | PASS on base and HEAD, two runs each (table above) |
| `git diff --check`, fence, workshop fingerprint `5d4b9ee3...296f2a`, stray servers / browsers | clean; within the fence; unchanged; none left |

Notes on the full Chromium drive:
- **Failures:** the 4 failures (A03b, A10, A12, E13) are the identical base failures.
- **New checks:** P01–P08b all pass.
- **Audit:** Z01 zero console / CSP / 404 / 5xx / external errors.
- **Servers:** both stopped on SIGINT with empty stderr.
- **Software renderer:** D01 synced median is 1.32 s (base 1.11 s) and the mixed stand 0.90 s (base 0.90 s). The 1.79M-triangle and 2.4 s round-0 numbers are gone.

## Not verified
- **Native Windows Edge:** not run; it stays with the desktop combine pass.
- **GPU sample size:** the evidence is a sampled pan/orbit at 3 synced frames per camera step, not a continuous hand-driven interaction.
- **Owner visual sign-off:** still needed on the Sitka LOD2 impostor, especially at mid-distance.

# Repair round 2 (B5 only): owner-approved derived Sitka far LOD

**Owner decision (2026-12-06, in-thread):** "Approve derived 718-tri LOD (Recommended)". This is the approval option the review named for B5. Every other round-1 repair is kept unchanged: B1, B2, B3, B4, B6, P08 / P08b and the U19 regressions.

- **Restored.** `pack-trees.py` is the round-0 (`040c9408`) converter again: Sitka LOD slot 2 is `derive_far_lod` applied to the pinned workshop LOD1 `exports/sitka-spruce-mature-lod1.glb` (2,786 triangles, SHA-256 `8a835444...fae94`). The derivation keeps the trunk, drops the crown branch tubes, and keeps every 4th foliage card enlarged ×1.8 about its own centre, giving **718 triangles**.
- **Provenance.** `trees-provenance.json` gains `derivedLodApproval.sitka-spruce`. It records the derived-from LOD1 and its hash, the 718 triangles, the owner approval dated 2026-12-06 for this simulator view, and that the 22-triangle impostor and its atlas are not shipped.
- **Removed again.** The workshop LOD2 impostor GLB pin, the impostor atlas pin and its embedded texture, and the impostor-only runtime material and CORE-key code in `geometry.js`. Every B1–B4 and B6 runtime change stays.
- **Regenerated.** The TREES block is byte-identical to round 0: 8,849,311 bytes, SHA-256 `1e23823b21f49c0d4c1e92894588086ec225f5395146a0d7477cd00f31ddc1a3`. `--check` reproduces it.
- **Oracle updates.** Each restores the exact round-0 or derived values; none is weakened.
  - **U18:**
    - Sitka LOD2 sources the LOD1 file, its SHA is the LOD1 pin, and it has 718 triangles with Trunk bark + Crown foliage.
    - `derivedLods` and `derivedLodApproval` must be present, and approval must name 2026-12-06 and record that the impostor is not shipped.
    - No Sitka `lod2.glb` pin and no impostor texture key.
    - 8 embedded textures; the far LOD shares the species foliage material; zero impostor materials.
  - **U06:** 16 CORE images (the atlas is gone; the shared Sitka bark normal is not decoded twice).
  - **README:** the TREES section is updated to match.

## Gates (round 2)
| Gate | Result |
|---|---|
| Release build | PASS, 0 warnings, 0 errors |
| Debug build | PASS, 0 warnings, 0 errors |
| Module graph | PASS, 35 modules |
| `pack-trees.py --check` | PASS, block SHA-256 `1e23823b...ddc1a3` |
| Units (one uninterrupted run) | PASS, U01–U21 21/21 in 75 s, exit 0 |
| Full Chromium drive, 1920×1080, screenshots on | 78 passed / 4 failed: the same pre-existing base failures A03b, A10, A12 and E13. P01–P08b all pass; Z01 is clean; both servers stop on SIGINT with empty stderr. |
| GPU pan/orbit (Phase F), GTX 980M | PASS (table below) |
| `git diff --check`, fence, stray servers / browsers | clean; within the fence; none left |
| Workshop fingerprint (`LC_ALL=en_IE.utf8 sort`) | `5d4b9ee3...296f2a`, unchanged, 6,926 files |

GPU frame time, median / p95 in ms. The renderer was `ANGLE (NVIDIA Corporation, NVIDIA GeForce GTX 980M/PCIe/SSE2, OpenGL 4.5.0)`, at 1920×1080, using the same Phase F method as round 1.

| Stand / framing | HEAD round 2 (derived LOD) | Base runs 1 / 2 (round 1, same method) |
|---|---|---|
| 0.64 ha stand, 1,344 trees, fit | 3.0 / 6.0 | 2.7 / 14.8, 2.2 / 3.6 |
| 0.64 ha stand, close | 4.8 / 11.5 | 2.8 / 5.5, 2.7 / 5.6 |
| Mixed stand, fit | 2.5 / 4.4 | 2.1 / 3.5, 2.5 / 4.7 |
| Mixed stand, close | 4.9 / 12.3 | 3.4 / 6.9, 3.5 / 7.1 |

- **Acceptance (median ≤ 33.3 ms, p95 ≤ 50 ms): met everywhere.**
- **Against base:** the derived far LOD (718 triangles on every far Sitka, against the old V2 far LOD's 234) makes the large stand roughly 0.5–2 ms slower in median and up to about 6 ms slower in p95 than base. It stays 4–7× inside the limits.
- **Software renderer:** D01 synced median is 2.21 s (base 1.11 s).
