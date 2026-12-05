# Independent review round 2 of the Option 3 countryside surround

## Scope

G2 acceptance and G4 integration review of `multi-2d-view25d-option3-surround-v1` on `review/multi-2d-view25d-option3-surround-v1`. I reviewed candidate `0a8e71cdb5badac2634aaba01e9205e37a3d9d6e` against the pinned base `5660315cc0a77783fc8b4e22e9f13b7fa111ed36`, the approved mockup seed `cfbafe4da8a49f633196bdd8d0904c98b89406da` and the round 1 findings. The prepared review worktree was clean at intake. The installed `.p0ref/SitkaLab.Core.dll` SHA-256 matched `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

The local tracking ref and remote both report protected main at `bdeb6a324acaf4129c10fb0846faac8b64974360`. Integration has advanced to `03170b6a714963b103ace7b6cc6444a43f029707`. The two lines share the requested base and their changed path sets are disjoint. The results below apply to the pinned candidate tree. [Round 1 review](/media/jer/Files/CCF/Verification/view25d-option3-surround-20261205/INDEPENDENT-REVIEW-R1.md)

## Findings

### Blocking

None. Both round 1 blockers are resolved for the current stand geometries. The footprint and hedge use the displayed rack polygons, and all post-seed author and committer fields use the project role identity.

### Non-blocking

- **The terrain key still samples a finite set of points.** Outline vertices and 36 interior probes detect the regression fixture's same-footprint bump. A separate 1 m bump centred on the south edge at `(9, 0)` of an 80 × 40 m fixture leaves the key equal to the flat case even though a fresh build raises the ground at that point and 1 m outside it by 1 m. Production uses a flat elevation profile and the test server's slope is planar. This matters for finer non-planar terrain input. [Terrain probe](/media/jer/Files/CCF/Verification/view25d-option3-surround-20261205/independent-review-r2/terrain-probe.log)
- **Draping applies at the mesh vertices.** All 2,488 lane vertices meet the 20 mm lift over the actual ground triangles. Sampling 286,440 positions across the ribbon triangles found a worst interpolated penetration of 0.21 mm on flat terrain and 53.2 mm at the verge on the synthetic slope, near the end of the stand's X span. The reverse synthetic slope on the irregular fixture also reduced the drawn drop at a diagonal edge to 53 mm. In that case the sampled surround stayed below the plain irregular stand floor. The current flat and standard positive-slope cases passed the floor check. [Lane probe](/media/jer/Files/CCF/Verification/view25d-option3-surround-20261205/independent-review-r2/lane-surface-probe.log) · [Terrain probe](/media/jer/Files/CCF/Verification/view25d-option3-surround-20261205/independent-review-r2/terrain-probe.log)
- **Very narrow re-entrant shapes can be missed by the contour grid.** The current L-shaped and angled template geometry probes followed the exterior. In a separate U-shaped fixture with a 5.7 m wide, 40 m deep recess, the 0.5 m contour grid bridged the 0.1 m passage left between the two 2.8 m offsets. The farthest exterior sample was 31.66 m from a shrub. The woodland builder's four current shape templates do not expose that U-shaped recess. [Contour probe](/media/jer/Files/CCF/Verification/view25d-option3-surround-20261205/independent-review-r2/contour-probe.log)
- **Hardware GPU frame pacing remains untested on this Linux laptop.** The saved mixed-stand software-rendering median was 919.8 ms on this candidate and 757.5 ms on base. The draw samples were 206,336 triangles / 43 calls and 52,144 triangles / 28 calls, respectively. [Candidate telemetry](/media/jer/Files/CCF/Verification/view25d-option3-surround-20261205/drive-r2/telemetry-1920x1080.json) · [Base telemetry](/media/jer/Files/CCF/Verification/view25d-option3-surround-20261205/baseline-drive/telemetry-1920x1080.json)

## Requirement verdicts

| Requirement | Verdict and evidence |
| --- | --- |
| Live owner-approved Option 3 | Pass. A route and embedded-resource entry load the separate Three.js surround layer. The saved views show field hedges, the farm lane and the muted valley backdrop. |
| Boundary, clearance and continuous mixed hedge | Pass for current stand shapes. Each valid displayed polygon contributes its own outline. An eligible extent contributes only when its area lacks a usable polygon. The union distance drives hedge placement, scenery clearance and the verge. The ground drop uses interior depth to the exterior, and the base-height sampler projects onto the nearest rack polygon. The grid and nearest-edge approximation have the limits above. |
| Survey line and corner pegs | Pass. U15 checks the layer's objects and source inspection confirms the pale outline is the existing MG-07 `rack-border:<areaId>` `LineLoop`, present in the unchanged `geometry.js` on base. |
| Presentation-only and deterministic | Pass. The surround imports vendored Three.js only, uses seeded procedural layout and leaves the MapFrame, stand counts, simulation, resources and saves alone. U15 compares positions, texture bytes and instance matrices. U16 verifies the stand group and pick lists are independent, surround objects are non-pickable, and stand counts are unchanged. The saved mixed and workshop engine readouts are identical to base. |
| Palette and camera | Pass. The mockup palette uses 10% desaturation and 7% mist tint for the scenery. World +X stays east and world +Z becomes scene −Z. The camera code still starts at 40° from vertical and the existing overhead snap preserves target, zoom and azimuth. Saved A03 and A03b telemetry confirm the expected angled mount and 2.5D orientation. |
| Stand layers and corridors | Pass in the checked fixtures. U14 checks path, road and relief-skin seams. U16 verifies clearance against the rack union and path/road/patch footprints on two 40 m racks and the 16 × 80 m lanes. It checks 51,281 surround sample points on the latter, with zero footprint contacts using a 0.5 m margin. Saved E07 and W02–W08 cover the crop halo, deadwood, stumps, brash, regeneration, shelters and undergrowth. |
| Rebuilds and disposal | Pass. U17 confirms unchanged inputs reuse the layer and a stand switch releases old layer resources exactly once. Destroy disposes the layer and shared assets, repeated destroy is harmless and remount allocates a fresh set. Saved E06 and W06 pass. E13 has the baseline-equivalent first-remount drop below. |
| Tests, fence and neutral identity | Pass. Both runners retain U01–U14 and append U15–U17. The source and identity audits below passed. |

### Boundary and browser observation

On the 16 × 80 m lanes, the true east edge ends at X = 32 m and the easternmost plant centre is X = 34.95 m. All 984 independently sampled points on the 2.8 m offset contour are covered by a shrub envelope. The irregular fixture includes a step and sloped edges. It covers all 1,272 samples of its offset, and the farthest of 548 true exterior samples is 4.09 m from a plant centre at the concave step. Additional plan-view probes at 0.05 m spacing covered the complete contour for an L with three horizontal lanes and a strongly angled stand with two clipped lanes. Restoring padded extents moves the pine hedge to X = 99.95 m and fails the east-edge, continuity and outside ground-drop assertions.

I inspected both 1920 × 1080 preset overviews and both workshop captures. The near and east hedge runs follow the visible rack edges, the west line follows the rack where it is visible between crowns, and the north return can be seen in sections around the canopy. Parts of the north return are obscured or out of frame. The pale border remains distinct from the planted hedge. The geometric measurements above use the true polygon exterior in plan view. The supplied browser images are angled views, so the visual audit does not include a separate overhead capture. [Scots pine and Sitka](/media/jer/Files/CCF/Verification/view25d-option3-surround-20261205/drive-r2/scots-pine-sitka-overview-1920x1080.png) · [Mixed stand](/media/jer/Files/CCF/Verification/view25d-option3-surround-20261205/drive-r2/mixed-sitka-oak-beech-overview-1920x1080.png) · [Workshop stumps and brash](/media/jer/Files/CCF/Verification/view25d-option3-surround-20261205/drive-r2/W-workshop-stump-brash-undergrowth-1920x1080.png) · [Workshop regeneration](/media/jer/Files/CCF/Verification/view25d-option3-surround-20261205/drive-r2/W-workshop-sapling-shelter-1920x1080.png)

## Checks run independently

Commands ran from the prepared review worktree. `$evidence` refers to [the external evidence directory](/media/jer/Files/CCF/Verification/view25d-option3-surround-20261205/independent-review-r2).

| Check | Result |
| --- | --- |
| `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` | Exit 0, 0 warnings, 0 errors. |
| `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs --out "$evidence/module-graph.json"` | Exit 0, 34 acyclic modules reachable from `main.js`, one module script tag. |
| `SKIP_DRIVE=1 bash Tools/MultiRackSitkaP1Lab/tests/view25d-slice/run-view25d-slice-linux.sh "$evidence"` | Exit 0 on Node v26.14.0, 17 passed and 0 failed. U15 150 assertions, U16 40, U17 24. |
| `bash -n` on `run-view25d-slice-linux.sh` and `run-view25d-slice-edge.sh` | Both exit 0. Compared all 14 original test blobs and runner calls with base. |
| `CCF_REVIEW_MUTATION=extent node --import "$evidence/mutation-hook.mjs" Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-surround-layout.mjs` | Expected exit 1. In-memory mutation reintroduced extent unioning. The hook continued through assertion failures to exercise the production regression, recording 31 failures including 23 across the three production-shaped fixtures. |
| `CCF_REVIEW_MUTATION=lane node --import "$evidence/mutation-hook.mjs" Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-surround-isolation.mjs` | Expected exit 1. The original analytic lane height produces −37.4 mm at the lowest flat-terrain lane vertex. |
| `CCF_REVIEW_MUTATION=cache node --import "$evidence/mutation-hook.mjs" Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-surround-isolation.mjs` | Expected exit 1. The original four corners and centre fail the same-footprint bump check. |
| `node "$evidence/contour-probe.mjs"`, `node "$evidence/terrain-probe.mjs"` and `node "$evidence/lane-surface-probe.mjs"` | All exit 0. Reports contain the independent plan-view coverage, cache collision and drawn triangle measurements above. |
| `git diff --check 5660315cc0a77783fc8b4e22e9f13b7fa111ed36..0a8e71cdb5badac2634aaba01e9205e37a3d9d6e` and `git ls-remote origin refs/heads/main refs/heads/integration/2d-sim` | Clean diff and refs as listed in Scope. |
| Saved Chromium evidence comparison | Read both 1920 × 1080 logs and JSON telemetry and inspected four R2 screenshots. Browser verification for this review uses the supplied runs. |

## Pre-existing browser failures

The pristine-base run reports 62 passes and four failures. The R2 candidate reports 65 passes and four failures. The three extra passes are U15–U17. Each run has 44 browser passes and four server shutdown/stderr passes. The candidate reports no startup timeout or console, CSP, 404/5xx or external-request issue. Z01, E09 and W09 pass.

| Assertion | Base and candidate comparison |
| --- | --- |
| A03b | Failure lines and orientation telemetry match. The 2.5D comparisons pass (north Y 405.34 above south Y 782.08, east X 1055.39 right of west X 592.68). The 2D screen-space comparisons fail on both. |
| A10 | Failure lines match, with zero solid rings and zero collars. |
| A12 | Failure lines match, with zero dashed rings and one solid ring. |
| E13 | Base drops from 75 geometries / 13 textures to 70 / 12 at first remount. R2 drops from 90 / 14 to 85 / 13 at the same point. Both then stabilize. R2 stays +15 geometries and +1 texture over base across all seven samples. Both retain 12 pine batches on the asset path and report zero WebGL errors. |

[Base Chromium log](/media/jer/Files/CCF/Verification/view25d-option3-surround-20261205/baseline-drive/view25d-slice-linux.log) · [R2 Chromium log](/media/jer/Files/CCF/Verification/view25d-option3-surround-20261205/drive-r2/view25d-slice-linux.log)

## Fence, provenance and identity

- The 20 candidate paths are nine seeded mockup files and eleven post-seed paths. The latter are `adapter.js`, `surround.js`, one line each in `MultiRoutes.cs` and `SitkaP1.Ui.csproj`, six slice-test paths (two runners, three tests and a helper) and the builder handoff. The browser driver, `geometry.js`, `paths-road.js`, Core, saves, Unity assets and protected reference files are unchanged.
- The mockup folder is byte-identical to the approved seed. I verified the packed payload and its three decoded modules against the provenance SHA-256 values and the vendored runtime module bytes. The seed contains nine files totalling 1,119,837 bytes.
- The seed object remains `cfbafe4da8a49f633196bdd8d0904c98b89406da` with its original `CCF Local Seed` author and committer. All three post-seed commits (`151cec10`, `71359097`, `0a8e71cd`) have author and committer `CCF Build Agent <ccf-build-agent@users.noreply.github.com>`. Reviewed commit messages, added content, UI labels and vendor attribution. The model credit and collective upstream licence attribution contain no personal names.

INTEGRATION DECISION: APPROVE
