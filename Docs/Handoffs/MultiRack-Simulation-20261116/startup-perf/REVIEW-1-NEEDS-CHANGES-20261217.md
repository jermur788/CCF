# Independent review: multi 2.5D startup and loading veil

> **Record note.** Independent review by Claude Opus 5.5 (high) in a fresh read-only thread. Builder: GPT-6.3 Astra (high).
> The reviewer's report is reproduced in full. Only a local evidence path was replaced.
> Superseded: the defects were repaired, and the final head was approved in [REVIEW-2-APPROVED-20261217.md](REVIEW-2-APPROVED-20261217.md).

**Verdict: NEEDS CHANGES**, for exact head `605ba255d8b44b60f5cc690ffeff54007c8b474b` against base `93706cd5`.

The speed-up is real, and every frame I compared is pixel-identical to the base. The problems are in the failure and timeout handling: two ordinary situations permanently remove the stand view where the base kept working.

Unless a defect says "from reading", I reproduced it in Chromium 1259 on the Intel UHD 630.

Line numbers refer to `src/Ui/multi/map/view25d/adapter.js` unless another file is named.

## Defects

### Blocking

**1. A tab hidden for 30 s during loading loses the woodland, even though it was fully drawn** (`:2326`, `:2329-2351`)
- **Cause:** the reveal polls the GPU fence with `requestAnimationFrame`, which stops in a hidden tab. The 30 s timer keeps running.
- **Opened in a background tab:** the frame was drawn at 2.5 s. At 31.4 s the view was destroyed, and returning to the tab showed only the reload notice.
- **Hidden partway through loading, back at 36 s:** same result. Back at 10 s, it recovered.
- **Base, same test:** the stand is there on return.
- **Smallest fix:** pause the deadline while `document.hidden`. If the frame has already been drawn when the deadline arrives, clear the veil and do not call `failLoading()`.

**2. One failed later pack destroys the whole stand view mid-game** (`:2400-2427`, `:2730-2735`)
- **Scenario:** turn on the Undergrowth overlay and let `regen.bin` return one 503.
- **Result:** the canvas is gone within about 10 ms, with a reload notice. Switching the overlay off does not bring it back, and nothing retries.
- **Base:** a failed group degrades alone, and its own tests prove that for deadwood, regeneration and pine.
- **It also happens for a pack no longer needed:** I requested pine, switched back to the original stand, then let pine fail. The view was still destroyed.
- **Smallest fix:** once a stand is on screen, treat a failed `pine`, `deadwood` or `regen` pack as unavailable. Rebuild from the latest frame and retry later with a backoff, so it does not retry on every render. `geometry.js` already supports these fallback states.

### Should fix

**3. The page is never told the view died** (`:2310-2317`)
- **Cause:** `failLoading()` destroys the renderer but `main.js` still has `standViewAvailable = true`.
- **Controls after a failure:**
  - Fit stays enabled.
  - T announces "Overhead view centred on the selected tree."
  - "Inspect in the stand" is still offered, then says it could not start.
- **Inspection and focus:** an open inspection leaves its bar and Close button over an empty map. Focus drops to `BODY`, not the notice.
- **Context loss caught at the fence** takes this same path.
- **Smallest fix inside the fence:** call the existing `deps.onContextLost` callback, then replace the notice text. If the failure is synchronous inside `mount()`, throw so the page's own handler runs.

**4. The deadline can discard a frame that has just finished** (`:2326`)
- **Cause:** the first draw blocks the main thread for about 0.9 s. If the deadline falls inside that draw, the timer fires before the first fence check.
- **Confirmed with shortened deadlines:** drawn at 3215 ms, destroyed at 3221 ms.
- **Margin on slow machines:** software rendering took 17.0 s here, and 25.0 s with 4× CPU throttling. A busier or weaker machine could pass 30 s. The fix for defect 1 covers the drawn case.

**5. Rack and zoom commands during the first load are lost** (`:2779-2781`)
- **Scenario:** press E, then zoom in, while the veil is up.
- **Result:** the interface says rack B, but the camera shows the whole stand at zoom 1 (target x 20). The base frames rack B at zoom 1.25 (target x 30).
- **Smallest fix:** keep `pendingFocusAreaId` when there is no built area to frame yet.

**6. Crop Tree inspection turns see-through when a pack loads** (`:2392`)
- **Scenario:** turn on "Reduce crown opacity", open an inspection (which pauses that aid), then turn on Undergrowth.
- **Result:** the inspected tree and stand become translucent, and 53,307 pixels differ from the base. Before the toggle the two were identical.
- **Smallest fix:** `if (crownOpacityReduced && !inspection?.crownAidPaused)`.

**7. The handoff misses a failing test.** `tests/view25d-slice/test-camera-controls.mjs` passes on the base and fails on this head in all four runs. The real count is 20, not 19.

### Minor

- **8. Later loads flash a full veil** (`:2355-2361`). The first Undergrowth use covered the map for about 1.0 s. Every primitive is disposed and uploaded again for one new pack. The base had no interruption. This may be acceptable, but the owner should decide.
- **9. Errors are swallowed** (`:2424`). `catch {}` logs nothing, so a player report cannot be diagnosed. Add `console.error`.
- **10. The fallback decoder is stricter than the base** (`packs.js:62`). The base ignored a rejected `img.decode()` after a successful load; now it fails the whole view. From reading, uncertain in practice.
- **11. Remount race** (`packs.js`, `loadPack`). Pack bytes are registered before their images decode. A destroy and remount in that gap could throw "Incomplete woodland assets". From reading and uncertain; the page never remounts today.

## Results by item

**1. Lifecycle**
- **Clean:** resize while loading, context loss during a later pack, and inspection open during a pack load (apart from defect 6).
- **No leaks:** 12 remounts and 12 stand switches showed no growth in geometries, textures, programs or fences, and packs were not fetched twice.
- **Retry:** a manual remount after a failed fetch works, but the page never does this and the old notice stays visible.
- **Pack mapping is complete:** I compared `standPacks` with every place the geometry uses pine, deadwood and regeneration.

**2. Veil.** The canvas and veil appear in the same step, so nothing shows uncovered. The veil is opaque, then fades. The author's `veil.mjs` passes all its modes. It does not cover hidden tabs, later failures or page state.

**3. Fidelity.** All 923 mesh arrays and 58 textures match, and all 9 generated blocks are byte-identical when expanded. The four startup screenshots have identical hashes. Pine, stump/snag/log, regeneration and return-to-start frames had zero differing pixels.

**4. Speed.** The claim is fair: both builds use the same completion rule and a forced GPU finish. The fade is excluded, and the handoff says so.

| Stand at 1920×1080 (two runs each) | Base | Feature |
|---|---:|---:|
| Scenario 1 | 5.73 s, 5.47 s | 2.61 s, 2.36 s |
| Mixed | 6.12 s, 6.11 s | 2.56 s, 2.42 s |

Renderer memory after start also fell, from about 1063 MB to 511 MB.

**5. Converters**
- `binary_packs.py`, `pack-trees.py --check` and `pack-hedgebank.py --check` pass, the last against its real source files. The new provenance hashes are truthful.
- `pack-ground.py --check` fails identically on base and feature here, so it is not caused by this change.
- Hawthorn sources on this machine do not match their pin on either build. Sources for the V2, pine, paths, deadwood and regeneration converters were not available, so I did not run those.

**6. Build and fence.** Clean Release build with 0 warnings and 0 errors. The module gate passes with 47 modules. `git diff --check` and the file fence are clean. I found no personal names or host paths in the changes or commit messages.

**7. Existing tests.** See the table. With adapted scratch copies, all 20 pass every assertion the base passes, so they show no regression in geometry or drawing. They cannot detect defects 1–6.

**Not checked:** other browsers or GPUs, the wider gate suites, the Python byte-identity checks (they could not run in my exported copies), and full simulation journeys.

## The failing tests

"Loading only" means the test needs a new data location, fault-injection point or an awaited load. "Replaced" means it asserts the old staged loading.

| Test | Classification |
|---|---|
| `test-asset-geometry` | Loading only |
| `test-mg-units` | Loading only (3 of 127 assertions) |
| `test-workshop-payload` | Loading only |
| `test-realistic-trees` | Loading only (data location and fault injection) |
| `test-paths-road-assets` | Loading only, plus an import rule that must allow `packs.js` |
| `test-paths-road-layout` | Loading only (fault injection) |
| `test-scots-pine-assets` | Loading only (fault injection) |
| `test-scots-pine-readiness` | Loading only. Keep its failure cases; they support the fix for defect 2 |
| `test-workshop-readiness` | Loading only. Same note |
| `inspect-stand-clarity` | Loading only (synchronous mount) |
| `test-instand-inspection` | Loading only (synchronous mount) |
| `test-surround-disposal` | Loading only (synchronous mount) |
| `test-camera-controls` (**not in the handoff**) | Loading only (synchronous mount) |
| `test-hedgerow-hawthorn-oak-beech` | Data location, then staged display replaced |
| `test-hedgerow-foundation` | Data location, then staged display replaced |
| `test-beech-pass5` | Replaced (hidden, then drawn) |
| `test-oak-pass5` | Replaced |
| `test-sitka-pass7` | Replaced |
| `test-scots-pine-adapter-readiness` | Replaced. Its failure cases describe the degradation lost in defect 2. One error message also lost the words "paths-road" |
| `test-tree-readiness-no-flash` | Replaced (checks old source text only) |

The author's classification is broadly right, apart from the missing test. However, "intentionally replaced" should not cover losing per-group degradation after the stand is on screen; that is defect 2.

## Cleanup

My checkout is clean with no untracked files, detached at the reviewed head. I made no commits, pushes or PRs. All servers and browsers I started are stopped, and I did not touch ports 33767, 43649 or 46593 or the author's worktree. My probe scripts and logs were kept in temporary local storage outside the repository.
