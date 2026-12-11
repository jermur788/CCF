# Independent re-review — Oak Pass 2 Repair 1

| Field | Value |
|---|---|
| Reviewer | OpenAI / GPT-6.1 Sol (`gpt-6.1-sol`), high reasoning effort, Codex harness in T3 Code |
| Independence | Fresh review session and worktree; builder was Anthropic / Claude Opus 5.5. No production fixes made. |
| Started, UTC | 2026-12-11T07:29:51Z |
| Verification completed, UTC | 2026-12-11T07:34:35Z |
| Timestamp source | Actual `date -u +%Y-%m-%dT%H:%M:%SZ` calls |
| Reviewed feature | `72b01972d9999551e9d15d74d51a98b9a8543841`, `origin/feat/multi-2d-oak-pass2-assets-v1` |
| Original candidate | `01961e6e4a60b85a35d8c2ccf39b569b7fb1496e` |
| Prior review / parent of this document | `af429c3615e0977b2e0817fc0998366848a1053b` |
| Base | `17025bd3cf5bebcba1926284553d74c98d58a9aa`, `origin/integration/2d-sim` |
| Protected main | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Canonical context commit found in feature ancestry | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Review destination | `review/multi-2d-oak-pass2-assets-v1` |
| Scope | Focused R1 closure and required offline reruns; G2/G3 review input. No integration or rendered owner acceptance claimed. |

INTEGRATION DECISION: APPROVED

New findings: **0 blocker / 0 major / 0 minor / 0 nit**. R1 is closed. Prior R2 is deferred by the binding owner ruling in the re-review packet and does not block this decision.

## R1 closure

Reviewed `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:4334` (`rackExposedEdges`), `:4369` (`oakGrowthFormAt`), `:6279` (per-rack cache) and `:7161` (scene call). The cache uses the other shown rack polygons. Form selection measures to exposed boundary portions, with the documented 0.5 m cells and 0.5 m outward probe, and retains the existing `max(3 m, crownRadiusM)` band. The extraction-strip drawing does not enter this classification. Fully enclosed racks retain a valid polygon diagnostic even when they have no exposed edges.

I wrote an independent probe outside the repository, imported the actual feature geometry module, created its real shared primitives and called **`buildStandScene`**. Assertions inspect its asset-layer records and scene diagnostics. These are offline scene-construction checks, not GPU rendering.

| Independent case | Exact result |
|---|---|
| Three adjoining 20 × 80 m racks, x=0..60 and z=0..80 | **6/6 PASS**. Middle oak **(39,40) = interior**; perimeter controls **(59,40) = open**, **(1,40) = open**. Additional seams at (19,40), (21,40), (41,40) are interior. Oaks use height 22 m, DBH 46 cm, crown base 9 m and radius 4.11 m. |
| Actual extraction-strip scene between Rack 1 and Rack 2 | **4/4 PASS**. Both racks have 75% Sitka stems to enable the floor/strip path. The corridor reports width **4 m**, centre x=20; **2 drawn strip pieces** have geometry. Oaks at (17,40) and (23,40), beside the x=18..22 strip, both remain interior. |
| Partially shared edge | **6/6 PASS**. Neighbour covers only z=20..60 of an 80 m side. Shared-midpoint and near-end oaks remain interior; both exposed side portions select open. Exposed boundary length is **160 m of 200 m**. |
| Reversed polygon winding | **5/5 PASS**, same partial-edge forms. |
| Partial-edge polygons and stems rotated together by 0.53 radians | **5/5 PASS**, same forms on diagonal boundaries. |
| Concave L-shaped rack, open notch | **3/3 PASS**, both inward-facing exposed edges and the outer edge select open. |
| Same concave rack with adjoining rack filling the notch | **4/4 PASS**, both formerly exposed notch edges and the filling rack's inner corner become interior; outer edge stays open. |
| Duplicate and collinear polygon vertices | **5/5 PASS**, unchanged partial-edge forms. |
| Neighbour removed from `visibleAreas` | **1/1 PASS**, the newly exposed side selects open. |
| Fully enclosed rack | **2/2 PASS**, interior and `withoutPolygon = 0`. |
| Missing polygon | **2/2 PASS**, interior fallback and `withoutPolygon = 1`. |
| Total | **43/43 assertions PASS**, exit 0. |

The probe and full output are `independent-probe.mjs` and `independent-probe.log` in the evidence directory below. The sampling remains a presentation approximation at its declared resolution; this review does not certify arbitrary sub-cell slivers or gaps as exact polygon-union geometry.

## U28 B2 regression sensitivity

Inspected `tests/view25d-slice/test-oak-pass2.mjs:238`. B2 checks nine actual scene records, exposed length **80 m of 240 m**, form totals **4 open / 5 interior**, enclosed-rack handling and no-polygon handling.

After the unmodified slice finished, I temporarily applied each mutant independently to the feature `geometry.js`:

| Mutant | Observed result |
|---|---|
| Omit `oakExposedEdgesOf(area)` from the real scene call | **Killed**, exit 1 at B2's adjoining-rack assertion (`:258`), after **9 PASS groups**. |
| Replace the neighbour containment test with `exposed = true` | **Killed**, exit 1 at the same B2 assertion, after **9 PASS groups**. |

**2/2 mutants killed.** Original bytes were restored after each mutant, including on failure through `finally`. `git diff --quiet` passed after each restore. The repository-root `git diff --quiet 72b01972 -- Tools/` was empty before normal verification and again after all mutations. Restored geometry SHA-256: `0c5b13449836608ed61819c366bf0963c428b599294da1470556c2cf6fe74f7d`. The final restored U28 run passed **27/27 groups**, exit 0. Logs: `mutation-check.log`, `ignore-scene-neighbours.log`, `force-all-cells-exposed.log`, `restored-u28.log`.

## Prior R2 — deferred by owner ruling

The re-review packet explicitly accepts and defers the hedgerow oak's interior form to a separate countryside/surround follow-up. That lane will widen the approximately **6.87 m** surround clearance envelope to fit the open-grown crown's approximately **12.9 m** reach at the layout reference height, then switch the reused form. Keeping the interior form here is intentional to preserve clearance and avoid overlap with the active Demo 1 Woodland Builder lane.

This latest binding ruling supersedes the older blocking/open wording in `BUILD-HANDOFF.md` §6 and the prior review. It does not claim that open-grown hedgerow reuse is implemented. No surround change is requested or made by this reviewer.

## Required reruns

Commands are relative to `Tools/MultiRackSitkaP1Lab`. Tool variables used below:

```bash
NODE="$HOME/.local/share/vite-plus/js_runtime/node/26.15.0/bin/node"
EVIDENCE="/media/<user>/Files/CCF/Verification/view25d-oak-pass2-rereview-20261211"
WORKSHOP="/media/<user>/Videos/ZX20-Backup-20261207/data/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202"
export NODE_OPTIONS=--no-warnings
```

Verified Node **v26.15.0** and `/usr/bin/dotnet` **8.0.133** from the lab directory under its `global.json`. SDK 10 was not used for the build. The supplied `.p0ref` directory was copied without changing its read-only source from `/media/<user>/Files/CCF-2d-worktrees/multi-2d-oak-pass2-feature-20261210/Tools/MultiRackSitkaP1Lab/.p0ref`. The copied DLL hashes **`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`**. It remains ignored and uncommitted. `build-p0-core-ref.sh` was not run.

| Check / command | Actual result |
|---|---|
| `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers --artifacts-path "$EVIDENCE/build-artifacts"` | **PASS, 0 warnings / 0 errors**, exit 0. Both Core and Ui build outputs/intermediates are outside the repository. `release-build.log`. |
| `$NODE build/2d-gate/module-graph.mjs` | **41 modules PASS**, acyclic, all reachable, **1 module script tag**. `module-graph.log`. |
| `python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --workshop "$WORKSHOP" --check` | **10/10 PASS**: reproducible TREES, matching provenance, **7/7 other blocks byte-identical** to their pins, correct block order. `pack-check.log`. |
| `SKIP_DRIVE=1 NODE="$NODE" bash tests/view25d-slice/run-view25d-slice-linux.sh "$EVIDENCE"` | **28/28 units PASS, 0 failed**, exit 0. `view25d-slice-linux.log`. |
| `$NODE tests/crop-turntable/turntable.test.mjs` | **47/47 checks PASS**, exit 0. `turntable.log`. |
| `$NODE tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | **35/35 groups PASS**, exit 0. `hedgerow.log`. |
| `$NODE tests/view25d-slice/test-realistic-trees.mjs` | **25/25 groups PASS**, exit 0; also passed as U18. `realistic-trees.log`. |
| `$NODE tests/view25d-slice/test-sitka-pass5.mjs` | **38/38 groups PASS**, exit 0; also passed as U27. `sitka-pass5.log`. |
| `cd "$WORKSHOP/exports"` then `sha256sum -c SHA256SUMS.txt` | **40/40 OK**, exit 0. Workshop accessed read-only; no assets written, moved or deleted. `workshop-hashes.log`. |
| Repository-root `git diff --name-only 17025bd3 72b01972` and independent fence check | **14 changed files, 0 forbidden paths**. No surround, turntable, Core, Unity Assets, dialogs, tutorial, lenses, panels, multi.html/css, wwwroot, Packages, ProjectSettings, Docs/Project or `.p0ref` changes. `scope-and-hygiene.log`. |
| Repository-root `git diff --name-only 01961e6e 72b01972` | **4 files**: `geometry.js`, `test-oak-pass2.mjs`, `BUILD-HANDOFF.md`, `routing-ledger.jsonl`. Only **2 code/test files** in the repair. |
| `git diff --check 17025bd3 72b01972` | **PASS, 0 whitespace errors**, exit 0. |
| Candidate handoff name/path hygiene | **2/2 files PASS**, **0 personal-name or account-path matches** in the feature's committed handoff folder (`BUILD-HANDOFF.md`, `routing-ledger.jsonl`). |

TREES reproduced as **18,792,705 bytes**, SHA-256 `b466e11e9610fbcdfe542e788d815ef159f76fce81a13bca5a1770918303334a`.

### Slice counts

Counts are suite-reported named groups, not every nested assertion. U02 reports its bearings/defaults/normal checks separately; no mixed aggregate is claimed.

| Unit | Reported count | Unit | Reported count |
|---|---:|---|---:|
| U01 | 31 | U15 | 150 |
| U02 | 8 finite bearings + 5 non-finite defaults + sloped normal | U16 | 41 |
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
| U14 | 136 | U28 | 27 |

## Preservation, skipped gates and limits

The worktree was clean at entry and all four fetched remote pins matched the packet. The named local review branch was already checked out in another worktree. I used the permitted detached route based on `af429c36`, overlaid the exact feature lab for verification, and restored the review parent's `Tools/` before committing this document. Only this new document is committed, for a fast-forward push to the review branch. No merge or push to feature, integration or main is authorised or performed.

The prior `INDEPENDENT-REVIEW.md` remains byte-for-byte unchanged, SHA-256 **`47726ce2e26cde114ad01def4bacefeb24a3b4250c71313cd141118ffbdf00b4`**. It contains historical account paths; the packet requires preserving those bytes. This new document uses `$HOME/...` and `/media/<user>/...` path notation.

| Explicit skip / unverified area | Result |
|---|---|
| Live browser / Edge | **NOT RUN**, per packet. |
| CDP drivers | **NOT RUN**, per packet. |
| `selftest.sh` | **NOT RUN**, per packet. |
| Full `2d-gate.sh` | **NOT RUN**, per packet. |
| Core.Tests | **NOT RUN**, per packet. |
| Phase1Save.Tests | **NOT RUN**, per packet. |
| Unity | **NOT RUN**, per packet. |
| Real GPU appearance/performance and owner visual acceptance | **NOT RUN**; offline scene construction does not establish these. |
| Previously disclosed failing asset-geometry, asset-log-orientation and management-graphics suites | **NOT RUN** in this focused re-review; prior review contains candidate/base controls. |
| Dashboard synchronization/publication | **NOT RUN**; this packet permits only the new review document. Coordinator must ingest this result and verify dashboard publication separately. |

No browser or server was started; ports :33767, :43649 and :46593 were not used. No build server remained running after verification. At the final remote read, integration had independently advanced to `4504c833aeceb4b2c25c31ef2eb1d4ff159a6eb1`; feature, main and review still matched their supplied pins. All review comparisons remain against the packet's exact feature and base. Approval covers this focused repair and the owner-amended scope; integration/post-integration gates remain the integrator's responsibility.
