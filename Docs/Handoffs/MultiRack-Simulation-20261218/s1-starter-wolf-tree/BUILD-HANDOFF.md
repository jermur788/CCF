# Stage 1 starter Crop Tree and wolf rival

**Owner stop rule triggered.** No eligible pair exists in the Year-0 Scenario 1 starter. All 19 Rack 1 crop candidates together had **zero coarse wolves in 95 top-five positions**. Changing the DBH margin alone cannot supply one. No selection, tutorial text, tests, simulation rules or starter settings changed. The current guide still points to MA-A-0099 and Field Tag 1, MA-A-0093.

Builder branch `fix/multi-2d-s1-starter-wolf-tree-20261218` uses base and context `4a8786bad1482feb60e3abf364122dad0ccfc4a5` from `origin/integration/2d-sim`. The worktree was clean. Only this handoff and the routing ledger are in scope after the stop. No merge or PR.

## Closest examples

DBH is stem diameter at breast height in cm. Crown vigour comes from the view. Relative crown position and shields come from the same `competitorTag` used by the map and Tree tab.

- **MA-A-0099** is straight, Class A, Dominant, 26.2 cm. It exceeds the largest clean neighbour MA-A-0088 (24.8 cm) by 5.65%. All five rivals are below it. The current rank 1 is straight, 21.6 cm.
- **MA-A-0057** is straight, Class A, Dominant, 26.0 cm. It leads MA-A-0055 (24.9 cm) by 4.42%, the next closest margin. Its only level rival is that shielded straight Crop Candidate.
- **MA-A-0118** is straight, Class A, Subdominant, 17.3 cm. It is the only candidate with a coarse tree anywhere in its report. MA-A-0122 (21.2 cm, Class C, CoDominant, 15.144 m tall) stands above it (12.726 m), ranks sixth by contribution and carries a Habitat Candidate shield. MA-A-0092 is a larger straight neighbour at 24.1 cm.

| Candidate | Rank | Rival | DBH cm | Form | Vigour | Relative crown | Shield |
|---|---:|---|---:|---|---|---|---|
| MA-A-0099 | 1 | MA-A-0093 | 21.6 | A · Straight bole | CoDominant | below | — |
| MA-A-0099 | 2 | MA-A-0095 | 22.4 | A · Straight bole | CoDominant | below | — |
| MA-A-0099 | 3 | MA-A-0096 | 21.8 | A · Straight bole | CoDominant | below | — |
| MA-A-0099 | 4 | MA-A-0101 | 18.6 | B · Minor sweep | Subdominant | below | — |
| MA-A-0099 | 5 | MA-A-0103 | 20.4 | A · Straight bole | Subdominant | below | — |
| MA-A-0057 | 1 | MA-A-0054 | 23.0 | A · Straight bole | CoDominant | below | — |
| MA-A-0057 | 2 | MA-A-0065 | 23.5 | A · Straight bole | CoDominant | below | — |
| MA-A-0057 | 3 | MA-A-0062 | 24.2 | A · Straight bole | Dominant | below | — |
| MA-A-0057 | 4 | MA-A-0061 | 21.0 | A · Straight bole | CoDominant | below | — |
| MA-A-0057 | 5 | MA-A-0055 | 24.9 | A · Straight bole | Dominant | level | Crop Candidate |
| MA-A-0118 | 1 | MA-A-0123 | 20.0 | B · Minor sweep | Subdominant | upper | — |
| MA-A-0118 | 2 | MA-A-0108 | 18.0 | A · Straight bole | Subdominant | level | — |
| MA-A-0118 | 3 | MA-A-0110 | 23.6 | A · Straight bole | CoDominant | upper | — |
| MA-A-0118 | 4 | MA-A-0124 | 22.2 | A · Straight bole | CoDominant | upper | — |
| MA-A-0118 | 5 | MA-A-0119 | 15.2 | A · Straight bole | Suppressed | below | — |

## Year-0 Rack 1 audit

Two fresh UI server runs produced identical candidate, neighbour and tag records. The engine's `crop` list matched the Rack 1 `isCropCandidate` flags. All 19 were living, unqueued and outside Habitat designations. Eighteen were straight and one had minor sweep. Of 126 trees, only MA-A-0122 had coarse branching. Its shield also prevents suggesting it even if the display were extended beyond five.

For the comparison only, use a straight Class A target and count living, unsuppressed A and B neighbours as clean. The largest clean neighbour for every candidate was Class A, so excluding B gives the same maxima. The existing 5% margin is tutorial calibration. Only MA-A-0099 clears it. The required wolf must be living, unqueued, unshielded, unsuppressed, tagged `coarse` and level or above in the engine's top five. None even passed the stem test.

IDs in the following tables omit the common `MA-A-` prefix. A means straight bole, B minor sweep and C coarse branching. The first five IDs are in engine rank order. The remaining IDs complete the 8 m report. The catalogue below gives DBH, form and crown for all 496 neighbour entries without repeating shared trees.

| Candidate | DBH cm | Form | Vigour | Largest clean ID (cm) | Count | Top five | Remaining neighbours |
|---|---:|---|---|---|---:|---|---|
| 0001 | 20.4 | B | Subdominant | 0025 (25.3) | 10 | 0002 0010 0014 0016 0006 | 0009 0018 0019 0023 0025 |
| 0011 | 24.3 | A | Dominant | 0021 (24.0) | 16 | 0020 0004 0013 0021 0003 | 0005 0007 0008 0012 0015 0017 0026 0027 0028 0029 0035 |
| 0021 | 24.0 | A | Dominant | 0031 (26.1) | 27 | 0026 0027 0020 0017 0013 | 0003 0004 0005 0007 0008 0009 0011 0012 0015 0018 0022 0024 0028 0029 0031 0032 0033 0035 0038 0039 0041 0042 |
| 0024 | 23.8 | A | Dominant | 0031 (26.1) | 36 | 0031 0022 0015 0026 0033 | 0005 0006 0007 0008 0009 0010 0012 0013 0014 0016 0017 0018 0019 0020 0021 0023 0025 0027 0028 0029 0030 0032 0034 0036 0037 0038 0041 0042 0043 0044 0048 |
| 0025 | 25.3 | A | Dominant | 0031 (26.1) | 28 | 0019 0023 0034 0022 0016 | 0001 0002 0006 0009 0010 0012 0014 0015 0017 0018 0024 0026 0030 0031 0032 0033 0036 0037 0040 0041 0047 0048 0049 |
| 0031 | 26.1 | A | Dominant | 0025 (25.3) | 37 | 0024 0033 0032 0041 0026 | 0008 0009 0012 0013 0015 0017 0018 0019 0021 0022 0023 0025 0027 0028 0029 0030 0034 0035 0036 0037 0038 0039 0040 0042 0043 0044 0045 0047 0048 0053 0054 0055 |
| 0049 | 24.2 | A | Dominant | 0025 (25.3) | 21 | 0052 0040 0050 0047 0036 | 0023 0025 0030 0032 0034 0037 0041 0043 0048 0053 0054 0058 0060 0062 0066 0069 |
| 0055 | 24.9 | A | Dominant | 0031 (26.1) | 34 | 0057 0061 0054 0051 0043 | 0029 0031 0033 0037 0038 0039 0041 0042 0044 0045 0046 0047 0048 0050 0053 0056 0059 0060 0062 0063 0064 0065 0067 0068 0070 0072 0073 0074 0075 |
| 0057 | 26.0 | A | Dominant | 0055 (24.9) | 37 | 0054 0065 0062 0061 0055 | 0037 0038 0041 0042 0043 0044 0045 0047 0048 0050 0051 0052 0053 0056 0058 0059 0060 0063 0064 0066 0067 0068 0069 0070 0072 0073 0074 0075 0076 0080 0083 0084 |
| 0059 | 23.6 | A | CoDominant | 0057 (26.0) | 20 | 0064 0056 0070 0063 0051 | 0039 0042 0044 0045 0046 0055 0057 0061 0065 0068 0074 0075 0077 0078 0079 |
| 0060 | 24.3 | A | Dominant | 0057 (26.0) | 28 | 0062 0066 0050 0058 0069 | 0036 0037 0040 0043 0047 0048 0049 0052 0053 0054 0055 0057 0061 0065 0067 0068 0071 0072 0073 0076 0081 0082 0084 |
| 0072 | 24.2 | A | Dominant | 0057 (26.0) | 35 | 0067 0073 0084 0065 0066 | 0050 0053 0054 0055 0057 0058 0060 0061 0062 0063 0068 0069 0070 0071 0074 0075 0076 0078 0080 0081 0082 0083 0087 0088 0089 0090 0091 0093 0095 0096 |
| 0088 | 24.8 | A | Dominant | 0099 (26.2) | 35 | 0096 0083 0091 0093 0084 | 0065 0067 0068 0072 0073 0074 0075 0076 0078 0080 0081 0082 0085 0086 0087 0089 0090 0092 0094 0095 0097 0098 0099 0101 0102 0103 0104 0106 0109 0112 |
| 0090 | 23.6 | A | CoDominant | 0099 (26.2) | 22 | 0094 0089 0095 0082 0081 | 0066 0069 0071 0072 0076 0083 0084 0087 0088 0093 0096 0099 0100 0103 0106 0107 0111 |
| 0092 | 24.1 | A | Dominant | 0088 (24.8) | 21 | 0086 0097 0105 0085 0102 | 0075 0077 0078 0079 0080 0088 0091 0096 0098 0101 0104 0108 0110 0112 0118 0119 |
| 0099 | 26.2 | A | Dominant | 0088 (24.8) | 34 | 0093 0095 0096 0101 0103 | 0081 0082 0083 0084 0087 0088 0089 0090 0091 0094 0097 0098 0100 0102 0104 0106 0107 0108 0109 0111 0112 0113 0114 0115 0116 0117 0121 0125 0126 |
| 0107 | 22.8 | A | CoDominant | 0099 (26.2) | 20 | 0111 0117 0103 0100 0115 | 0087 0089 0090 0093 0094 0095 0099 0101 0106 0109 0114 0116 0120 0121 0126 |
| 0118 | 17.3 | A | Subdominant | 0092 (24.1) | 18 | 0123 0108 0110 0124 0119 | 0092 0097 0098 0101 0102 0104 0105 0109 0112 0113 0116 0122 0125 |
| 0121 | 23.8 | A | Dominant | 0099 (26.2) | 17 | 0126 0114 0125 0115 0116 | 0099 0101 0103 0106 0107 0109 0111 0112 0113 0117 0120 0124 |

### Rack 1 tree catalogue

Each entry gives ID, DBH in cm, stem class and crown vigour. Read down each column.

| 0001–0042 | 0043–0084 | 0085–0126 |
|---|---|---|
| 0001 · 20.4 · B · Subdominant | 0043 · 21.6 · A · CoDominant | 0085 · 23.2 · A · CoDominant |
| 0002 · 21.8 · A · CoDominant | 0044 · 15.6 · B · Suppressed | 0086 · 18.7 · A · Subdominant |
| 0003 · 16.3 · B · Suppressed | 0045 · 21.7 · A · CoDominant | 0087 · 18.5 · B · Subdominant |
| 0004 · 16.1 · B · Suppressed | 0046 · 19.8 · A · Subdominant | 0088 · 24.8 · A · Dominant |
| 0005 · 20.4 · A · Subdominant | 0047 · 17.2 · B · Subdominant | 0089 · 19.6 · A · Subdominant |
| 0006 · 18.9 · A · Subdominant | 0048 · 16.9 · B · Subdominant | 0090 · 23.6 · A · CoDominant |
| 0007 · 19.3 · A · Subdominant | 0049 · 24.2 · A · Dominant | 0091 · 18.4 · B · Subdominant |
| 0008 · 21.4 · A · CoDominant | 0050 · 23.6 · A · CoDominant | 0092 · 24.1 · A · Dominant |
| 0009 · 18.2 · A · Subdominant | 0051 · 17.3 · A · Subdominant | 0093 · 21.6 · A · CoDominant |
| 0010 · 22.4 · A · CoDominant | 0052 · 20.7 · A · Subdominant | 0094 · 22.2 · A · CoDominant |
| 0011 · 24.3 · A · Dominant | 0053 · 17.0 · B · Suppressed | 0095 · 22.4 · A · CoDominant |
| 0012 · 18.7 · A · Subdominant | 0054 · 23.0 · A · CoDominant | 0096 · 21.8 · A · CoDominant |
| 0013 · 18.2 · A · Subdominant | 0055 · 24.9 · A · Dominant | 0097 · 19.7 · A · Subdominant |
| 0014 · 18.2 · A · Subdominant | 0056 · 19.6 · A · Subdominant | 0098 · 18.3 · B · Subdominant |
| 0015 · 20.9 · A · CoDominant | 0057 · 26.0 · A · Dominant | 0099 · 26.2 · A · Dominant |
| 0016 · 18.0 · A · Subdominant | 0058 · 20.9 · A · CoDominant | 0100 · 17.7 · A · Subdominant |
| 0017 · 18.2 · B · Subdominant | 0059 · 23.6 · A · CoDominant | 0101 · 18.6 · B · Subdominant |
| 0018 · 17.2 · B · Subdominant | 0060 · 24.3 · A · Dominant | 0102 · 16.8 · A · Subdominant |
| 0019 · 20.0 · A · Subdominant | 0061 · 21.0 · A · CoDominant | 0103 · 20.4 · A · Subdominant |
| 0020 · 21.3 · A · CoDominant | 0062 · 24.2 · A · Dominant | 0104 · 20.4 · A · Subdominant |
| 0021 · 24.0 · A · Dominant | 0063 · 18.4 · A · Subdominant | 0105 · 17.9 · A · Subdominant |
| 0022 · 21.7 · A · CoDominant | 0064 · 18.7 · A · Subdominant | 0106 · 15.7 · B · Suppressed |
| 0023 · 19.0 · A · Subdominant | 0065 · 23.5 · A · CoDominant | 0107 · 22.8 · A · CoDominant |
| 0024 · 23.8 · A · Dominant | 0066 · 18.7 · A · Subdominant | 0108 · 18.0 · A · Subdominant |
| 0025 · 25.3 · A · Dominant | 0067 · 20.7 · B · Subdominant | 0109 · 12.4 · B · Suppressed |
| 0026 · 23.5 · A · CoDominant | 0068 · 19.0 · B · Subdominant | 0110 · 23.6 · A · CoDominant |
| 0027 · 18.7 · A · Subdominant | 0069 · 21.6 · A · CoDominant | 0111 · 22.9 · A · CoDominant |
| 0028 · 18.8 · A · Subdominant | 0070 · 20.9 · A · CoDominant | 0112 · 19.3 · A · Subdominant |
| 0029 · 20.9 · A · CoDominant | 0071 · 14.4 · A · Suppressed | 0113 · 17.8 · A · Subdominant |
| 0030 · 16.1 · A · Suppressed | 0072 · 24.2 · A · Dominant | 0114 · 19.0 · A · Subdominant |
| 0031 · 26.1 · A · Dominant | 0073 · 20.6 · B · Subdominant | 0115 · 19.2 · A · Subdominant |
| 0032 · 17.5 · B · Subdominant | 0074 · 16.1 · B · Suppressed | 0116 · 20.4 · A · Subdominant |
| 0033 · 20.1 · B · Subdominant | 0075 · 22.0 · A · CoDominant | 0117 · 20.7 · B · Subdominant |
| 0034 · 21.9 · A · CoDominant | 0076 · 16.6 · B · Subdominant | 0118 · 17.3 · A · Subdominant |
| 0035 · 21.5 · A · CoDominant | 0077 · 16.5 · A · Suppressed | 0119 · 15.2 · A · Suppressed |
| 0036 · 20.8 · A · CoDominant | 0078 · 20.1 · A · Subdominant | 0120 · 14.2 · B · Suppressed |
| 0037 · 18.5 · B · Subdominant | 0079 · 17.6 · A · Subdominant | 0121 · 23.8 · A · Dominant |
| 0038 · 15.1 · B · Suppressed | 0080 · 19.6 · B · Subdominant | 0122 · 21.2 · C · CoDominant |
| 0039 · 18.6 · A · Subdominant | 0081 · 16.9 · A · Subdominant | 0123 · 20.0 · B · Subdominant |
| 0040 · 20.7 · A · Subdominant | 0082 · 22.7 · A · CoDominant | 0124 · 22.2 · A · CoDominant |
| 0041 · 18.4 · B · Subdominant | 0083 · 20.6 · B · Subdominant | 0125 · 19.6 · A · Subdominant |
| 0042 · 21.2 · A · CoDominant | 0084 · 21.1 · A · CoDominant | 0126 · 20.1 · A · Subdominant |

## Verification

From `Tools/MultiRackSitkaP1Lab`, set `P0_SEED` to the external pinned seed directory, `CustomAfterMicrosoftCommonTargets` to its `p0seed.targets`, `DOTNET` to the result of `command -v dotnet` and `TMPDIR` to the external scratch directory. The reference builder was not used. Server runs used separate scratch data and ran serially.

For the inventory, `node --input-type=module` took an in-memory probe on standard input using `makeScratch` and `withServer` from `tests/tutorial-flow-fix/harness.mjs`. To reproduce, follow `woodland` in the stands test. Read `view` for the fence, post `woodland/new` with the tutorial's custom `LESSON.starter` (seed 20261130, pure Sitka, 40 × 40 m, two racks, age 25, 1800 stems/ha, NeutralLegacy, optional switches off). Refresh `view`, confirm ecological year 0, post `candidates` and request `competition` for every Rack 1 crop ID. Join both report lists to view trees by ID. Evaluate `competitorTag(area, targetTreeId, rival.treeId, index + 1)` for each top-five position. Sort the full MA-A-0118 list by descending contribution to locate MA-A-0122. The probe was disposable and no test file was added under the stop rule.

| Command | Result on unchanged source |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Passed, 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | Passed, 48 modules, acyclic, one module script tag |
| `node --test tests/b11-playtest-fixes-20261218/stands.test.mjs` | 3 passed, 0 failed |
| `node --test tests/wave3-stage1-tutorial/wave3.test.mjs` | 6 passed, 1 failed, 1 skipped. Existing 12-card assertion sees 13. Original SVG check skipped without its input directory. |
| `node --test tests/tutorial-planting/chapter2.test.mjs` | 0 passed, 1 failed. Reproduced on untouched base at line 57, expected 7 steps and found 8. Later checks did not run. |

Repository checks from the root use `git diff --check 4a8786bad1482feb60e3abf364122dad0ccfc4a5..HEAD`, `git diff --name-only 4a8786ba..HEAD` and the packet's privacy scan. Only added-file hunk headers are expected to match the scan.

No browser playthrough, Unity run, independent review or integration was performed. A qualifying example would require a change to the starter or the requirements, which needs a separate owner decision.

## Owner decision: light rewording

The owner chose to keep the starter and selection rules and change the first paragraph of the Stage 1 `mark` note. This supersedes the earlier stop for wording only. The existing fix branch was already checked out in its clean builder worktree at `deda9266f0e4f61c117737ecab04534ff42dfe54`, matching the remote. Implementation and test commit `aad64e15f478e1f8b544ad6efd0d1432e56588e0` uses the proposed wording verbatim.

**Before**

> 1. Read the field tags around your Rack 1 Crop Tree. Look for a wolf tree (the big bad wolf). This large, poorly formed tree often stands as tall as its neighbours or taller (● level or ▲ above). Its spreading crown crowds out better stems. Removing it gives your Crop Tree room to grow.

**After**

> 1. Read the field tags around your Rack 1 Crop Tree. If you see a wolf tree (the big bad wolf), it is usually the first rival to remove. This large, poorly formed tree often stands as tall as its neighbours or taller (● level or ▲ above), and its spreading crown crowds out better stems. This young plantation has very few wolf trees, so most rivals here are straight neighbours of a similar size. Choose the one whose crown presses hardest on your Crop Tree.

### Starter data check

The Rack 1 catalogue above records one coarse tree among 126. A fresh Year-0 run also checked Rack 2, which the original catalogue did not cover. Using the inventory procedure above, count `competitorTag` stems marked `coarse` across both racks, then pass the Rack 1 reports to `releaseExample`. The in-memory probe ran before the change and again with the rebuilt UI.

- Rack 1 had 1 of 126 (MA-A-0122). Rack 2 had 0 of 126.
- MA-A-0099 remained the guided Crop Tree. Its five rivals in rank order were MA-A-0093, MA-A-0095, MA-A-0096, MA-A-0101 and MA-A-0103. Four were straight Class A and the fourth had Class B minor sweep. All five crowns were below the Crop Tree. Field Tag 1 remained MA-A-0093, a straight, unshielded rival.

### Checks for the wording change

The new test pins both paragraphs and the blank line. It reads the import-free lesson from Git at `4a8786bad1482feb60e3abf364122dad0ccfc4a5` into memory and compares all Stage 1 steps after substituting just the first paragraph in a copy. This needs the base commit locally and avoids a duplicate lesson fixture or temporary file. Both checks failed on the old wording and passed on the new wording.

Run from `Tools/MultiRackSitkaP1Lab` with the external seed and scratch settings above.

| Command | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Passed, 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | Passed, 48 modules, acyclic, all reachable, 1 module script tag |
| `node --test tests/s1-starter-wolf-tree-20261218/mark-wording.test.mjs` | 2 passed, 0 failed, 0 skipped |
| `node --test tests/wave3-stage1-tutorial/wave3.test.mjs` | 6 passed, 1 failed, 1 skipped. Same 13 cards versus 12 expected. SVG input absent. |
| `node --test tests/tutorial-planting/chapter2.test.mjs` | 0 passed, 1 failed, 0 skipped. Same 8 steps versus 7 expected. Later assertions did not run. |
| `node --test tests/b11-playtest-fixes-20261218/stands.test.mjs` | 3 passed, 0 failed, 0 skipped. MA-A-0099 measured 26.2 cm versus 24.8 cm maximum neighbour. |
| `git grep -niE 'Look for a wolf tree\|[.] Its spreading crown crowds out\|Removing it gives your Crop Tree room to grow' -- tests/` | 0 matches, exit 1. No further tests assert the old sentences. |

From the repository root, `git diff --check 4a8786bad1482feb60e3abf364122dad0ccfc4a5..HEAD` passed. `git diff --name-only 4a8786ba..HEAD` listed only the lesson, the new test, this handoff and the routing ledger. A byte comparison against the base lesson confirmed the exact paragraph replacement with every other byte unchanged. The privacy scan of `git diff 4a8786ba..HEAD` found no home paths, personal names or email addresses.

Ready for independent review on the fix branch. No browser playthrough, Unity run, PR or merge. Dashboard publication remains unverified.
