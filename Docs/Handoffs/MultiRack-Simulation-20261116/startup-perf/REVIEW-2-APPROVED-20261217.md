# Second review of `3009cc15`: woodland startup and loading veil

> **Record note.** Independent review by Claude Opus 5.5 (high) in a second fresh read-only thread. Builder: GPT-6.3 Astra (high).
> The reviewer's report is reproduced in full. Only a local evidence path was replaced.
> First review: [REVIEW-1-NEEDS-CHANGES-20261217.md](REVIEW-1-NEEDS-CHANGES-20261217.md).
> The defect numbers in this report's table follow the review brief, which left out the first review's item 8 (the veil on later loads). That was removed under a separate owner decision.
> Owner decision on finding 1: accepted for this combine. The background preload of Sitka and pine is parked as a follow-up.

**All ten first-review defects are fixed, and I found nothing blocking.** One medium finding needs an owner decision: opening a Sitka woodland after a broadleaf-only one briefly shows bare soil with no trees.

I tested the real page in Chromium on the Intel UHD 630, against a fresh build of the base.

## Findings

### 1. Medium, not blocking: a newly opened woodland can appear without its trees
**Where:** `adapter.js:2869`. A missing pack on an existing mount always loads in the background.

**Scenario:** the first woodland after opening the page has no Sitka, for example Woodland Builder with Sitka at 0%. The player then opens Scenario 1 or loads a Sitka save.

**What the player sees:**
- The new ground, hedges and panels appear with no stand trees, only bare soil. The trees then arrive in one step.
- The gap was about 330 ms for Scenario 1 and 390 ms for a loaded save.
- With the pack held, the stand stayed bare until the 30 s timeout. It then showed the older V2 Sitka, and the real trees after a retry.
- The base drew the trees in the first frame on both paths.

**Why I don't call it blocking:** it follows the stated rule for later pack loads, it is brief, and it can happen only once per page for Sitka. It does go against "one beat, never piecemeal". If the owner means that to cover every woodland opened, treat this as blocking.

**Smallest fix:** after the first reveal, quietly call `loadInBackground('sitka-spruce')` if it isn't installed. This needs no veil and adds nothing to the measured cold start. I have not tested it.

### 2. Low: some camera input during the first load is lost
Pan-button, drag and wheel input made behind the veil is discarded by the first fit. E, the zoom buttons and T are kept. Confirmed by using each during a held load. The fix is to queue these inputs, or ignore them deliberately.

### 3. Notes
- **Node test gaps:** two of my faults passed the Node tests I ran for them.
  - Skipping `configureHedge` on a recovered bank (`adapter.js:2481`). The current code is correct: the recovered picture was identical to a normal load.
  - Skipping the texture upload before a late group is published (`geometry.js:2854`).
- **Late pine:** with half the stand turned to pine, one pixel differs from the base by at most 3/255. This is invisible, and probably a draw-order tie.
- **Persistent pack failure:** retries stop after about 14 s. The fallback then stays until the group is needed afresh, for example by turning the overlay off and on. This matches the handoff.

## Results by item

### 1. First-review defects

| Defect | Result |
|---|---|
| 1. Hidden tab | Fixed. The author's 32 s test passes. I also held the ground pack for 40 s in a really hidden tab, with the real deadline; the woodland loaded on return. |
| 2. Failed later pack | Fixed. Repeated 503s left the view intact, with requests at about 0.2, 2.3, 6.3 and 14.3 s. |
| 3. Page state after failure | Fixed. Fit and zoom are disabled, T and the other keys do nothing, there were no errors, and focus moves to the notice. |
| 4. Deadline discarding a drawn frame | Fixed (author's probe re-run). |
| 5. E and zoom during loading | Fixed. |
| 6. See-through inspection | Fixed (author's probe re-run). A real middle-click inspection also stayed open through a pack load and matched the base. |
| 7. Missing test in the handoff | Fixed. |
| 8. Swallowed errors | Fixed. Causes are logged. |
| 9. Image fallback | Fixed (author's probe re-run). |
| 10. Remount race | Fixed (author's probe re-run). My own remount with packs held was also clean. |

### 2. Mid-game loading
- **Usable while loading:** with packs held, hover, selection, crop marking, pan, zoom, T, overlays and inspection all worked.
- **One-step arrival:** undergrowth went from nothing to all 256 patches in one frame.
- **No duplicates or leaks:** seven rapid toggles made one request. Resource counts stayed flat over six switches and four remounts.
- **Matches the base:** undergrowth, a real fell-and-plant plan, recruits, deadwood and inspection settled pixel-identical. Pine has the one-pixel difference above.

### 3. Paths to another woodland
No `/multi` script reloads the page. After the first woodland, every path reuses the mount and shows no veil.

| Path | Result |
|---|---|
| First woodland after opening or reloading the page | New mount, with the veil |
| Starting Menu to Scenario 1, including the tutorial starter | Tested: same mount, finding 1 applies |
| Loading a save | Tested: same mount, finding 1 applies |
| Woodland Builder used again | From code: same mount. Finding 1 applies only if Sitka is new to the page. |
| Controls lesson | From code: shows the woodland already open |

Oak and beech are always loaded, so moving from Sitka to broadleaf has no gap. Stumps or saplings in a save can arrive slightly later than the trees.

### 4. Updated tests
- **Assertions:** I compared the changes in all 20 files. Replaced assertions follow the new single-draw behaviour, and none is weaker in what it guards.
- **Coverage moved:** late arrival of separate groups is now checked mainly by the browser probes and retry cases.
- **Helper:** it feeds the real loader the shipped packs, and I found no hidden faults. Its GPU fence is mocked, so only the browser probes test that part.
- **Pine readiness rewrite:** sound. It caught stale loads, double mounts, missing retries and lost error causes.
- **My mutations:** I tried 20 faults. The suite caught 16, counting two pack-byte flips caught by other files in the suite. Two are the gaps above, and I judged the other two to have no real effect.

### 5. Python checks and browser drivers
- The three Python checks fail on this branch, but they already fail on the base with default arguments. No project gate runs them or the five drivers.
- I ran all five drivers at 1280×720 on this branch. `drive-wave4` and `drive-mg` pass.
- `drive-wave2`, `drive-ui-controls` and `drive-view25d-slice` fail with the same messages on the base. The first two stop early, so their later steps were not exercised.

### 6. Build and scope
- The Release build from a fresh clone had 0 warnings and 0 errors, and the module graph passes.
- All 45 Node tests pass, and `git diff --check` is clean.
- Every changed file is inside the fence, with no personal names or host paths in the content.

### 7. Merge with `c9b6d764`
It merges without conflicts. The build and module graph pass. A fell-and-plant run matched the base in all four screenshots. Four recovery probes and the new re-read tests also pass.

### Spot checks
- All 923 mesh arrays and 58 textures match the base hashes.
- Four cold-start screenshot pairs are byte-identical.
- Single 1920×1080 runs took 2.33 s and 2.42 s, against 5.27 s and 5.71 s on the base. That supports the claim, though the saving was slightly smaller than reported.

## Not checked
- Other browsers or graphics cards, and the wider gate suites.
- Saves containing pine or recruits; I used synthetic frames for those.

## Clean-up
My checkout is clean at the exact head, and no processes I started are running. I removed the scratch clones. Screenshots, logs and scripts remain in local storage outside the repository.

APPROVED for `3009cc152af5bb3737ef25cef6b9ff66d9e9bb70`
